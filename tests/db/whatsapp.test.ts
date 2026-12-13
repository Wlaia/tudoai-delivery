// Avisos pelo WhatsApp: o banco enfileira a cada etapa do pedido; a função de borda envia.
import type { PGlite } from '@electric-sql/pglite'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { instalarBanco, sql } from './instalar'

const DONO1 = '11111111-1111-1111-1111-111111111111'
const DONO2 = '22222222-2222-2222-2222-222222222222'
let db: PGlite
let loja: string
let outra: string
let zona: string
let item: string

const q = async <T = any>(s: string, p: unknown[] = []) => (await db.query<T>(s, p)).rows
const como = (uid: string | null, role = 'authenticated') =>
  db.exec(`reset role; select set_config('request.uid', '${uid ?? ''}', false); ${uid ? `set role ${role}` : ''};`)
const novoPedido = async (telefone = '24999034081') => {
  await como(null)
  const [{ t }] = await q(`select create_booking('Maria Souza', $4, null, null, 'Rua A, 10', $1, null, '', $2::jsonb, '', $3) t`,
    [zona, JSON.stringify([{ item_id: item, qty: 1 }]), loja, telefone])
  return (await q('select id from bookings where token = $1', [t]))[0].id as string
}
const status = (id: string, s: string) => q('update bookings set status = $2 where id = $1', [id, s])
const fila = () => q('select kind, phone, status, attempts from whatsapp_outbox order by created_at, kind')
const tipos = async () => (await fila()).map((l) => l.kind)
const ligar = (chave: string, valor: string, l = loja) =>
  q('insert into settings (store_id, key, value) values ($1, $2, $3) on conflict (store_id, key) do update set value = excluded.value', [l, chave, valor])
const reservar = () => q('select * from whatsapp_reservar()')
const cutucadas = async () => (await q("select count(*)::int n from net.log where body = '{}'::jsonb"))[0].n as number
/** Aviso solto, sem passar pelo gatilho. */
const enfileirar = async (quantos = 1) => {
  const p = await novoPedido()
  await db.exec('delete from whatsapp_outbox')
  await q(`insert into whatsapp_outbox (store_id, booking_id, kind, phone)
    select $1, $2, 'entregue', '5524' || lpad(g::text, 9, '0') from generate_series(1, $3) g`, [loja, p, quantos])
  return p
}

beforeAll(async () => {
  db = await instalarBanco()
  await db.exec('grant all on all tables in schema public to anon, authenticated; revoke all on couriers from anon; revoke all on push_config from anon, authenticated')
  await db.exec(`insert into auth.users values ('${DONO1}', 'um@exemplo.com'), ('${DONO2}', 'dono@exemplo.com');
    insert into store_members (store_id, user_id, role) select id, '${DONO1}', 'owner' from stores where slug = 'tudoai';`)
  await db.exec(sql('novo_cliente.sql'))
  await db.exec("delete from settings where key in ('opens_at', 'closes_at')")
  await db.exec("insert into push_config values ('whatsapp_url', 'https://x/functions/v1/whatsapp-enviar'), ('whatsapp_secret', 's')")
  loja = (await q("select id from stores where slug = 'tudoai'"))[0].id
  outra = (await q("select id from stores where slug = 'lanchonete-exemplo'"))[0].id
  zona = (await q('select id from delivery_zones where store_id = $1 limit 1', [loja]))[0].id
  await q('update items set stock = 5000')
  item = (await q('select id from items where store_id = $1 and price >= 20 limit 1', [loja]))[0].id
})

beforeEach(async () => {
  await como(null)
  await db.exec("delete from bookings; delete from couriers; delete from whatsapp_outbox; delete from net.log; delete from settings where key like 'wa%' or key like 'whatsapp%'")
  await ligar('whatsapp_auto', 'on')
})

const codigo = async (id: string) => (await q('select upper(left(token, 6)) c from bookings where id = $1', [id]))[0].c as string
/** O cliente escreveu "Quero acompanhar meu pedido nº X" do telefone informado. */
const acompanhar = async (id: string, fone = '5524999034081', l = loja) =>
  (await q('select whatsapp_acompanhar($1, $2, $3) r', [l, await codigo(id), fone]))[0].r as boolean
/** Pedido cujo cliente já escreveu, com a fila e os cutucões zerados. */
const pedidoAcompanhado = async (telefone?: string) => {
  const p = await novoPedido(telefone)
  await acompanhar(p, `55${telefone ?? '24999034081'}`)
  await db.exec('delete from whatsapp_outbox; delete from net.log')
  return p
}

describe('quem nunca escreveu não recebe nada', () => {
  it('pedido novo e mudanças de status não enfileiram', async () => {
    const p = await novoPedido()
    for (const s of ['aguardando_sinal', 'confirmado', 'realizado']) await status(p, s)
    expect(await fila()).toEqual([])
    expect(await cutucadas()).toBe(0)
    expect((await q('select accepted_at from bookings where id = $1', [p]))[0].accepted_at).not.toBeNull()
  })
})

describe('o cliente escreve para acompanhar', () => {
  it('enfileira a resposta para o telefone que escreveu e cutuca a função', async () => {
    expect(await acompanhar(await novoPedido())).toBe(true)
    expect(await fila()).toEqual([{ kind: 'acompanhar', phone: '5524999034081', status: 'pendente', attempts: 0 }])
    expect(await cutucadas()).toBe(1)
  })

  it('o WhatsApp às vezes entrega o número sem o nono dígito', async () => {
    expect(await acompanhar(await novoPedido(), '552499034081')).toBe(true)
    expect((await fila())[0].phone).toBe('552499034081')
  })

  it('não responde a outro telefone, outra loja, código errado, pedido antigo ou loja desligada', async () => {
    const p = await novoPedido()
    expect(await acompanhar(p, '5524911112222')).toBe(false)
    expect(await acompanhar(p, '5524999034081', outra)).toBe(false)
    expect((await q("select whatsapp_acompanhar($1, 'ZZZZZZ', '5524999034081') r", [loja]))[0].r).toBe(false)
    await ligar('whatsapp_auto', 'off')
    expect(await acompanhar(p)).toBe(false)
    await ligar('whatsapp_auto', 'on')
    await q("update bookings set created_at = now() - interval '3 days' where id = $1", [p])
    expect(await acompanhar(p)).toBe(false)
    expect(await fila()).toEqual([])
  })

  it('mensagem repetida só ganha outra resposta depois de 1 minuto', async () => {
    const p = await novoPedido()
    await acompanhar(p)
    await db.exec("update whatsapp_outbox set status = 'enviada'")
    await acompanhar(p)
    expect((await fila())[0].status).toBe('enviada')
    await db.exec("update whatsapp_outbox set created_at = now() - interval '2 minutes'")
    await acompanhar(p)
    expect(await fila()).toEqual([{ kind: 'acompanhar', phone: '5524999034081', status: 'pendente', attempts: 0 }])
  })

  it('passou de 200 no dia, não responde', async () => {
    const p = await enfileirar(200)
    expect(await acompanhar(p)).toBe(false)
    expect(await fila()).toHaveLength(200)
  })
})

describe('o que entra na fila depois que ele escreveu', () => {
  it('loja desligada não enfileira', async () => {
    const p = await pedidoAcompanhado()
    await ligar('whatsapp_auto', 'off')
    await status(p, 'aguardando_sinal')
    expect(await fila()).toEqual([])
  })

  it('cada status enfileira o seu tipo, para o número de onde ele escreveu', async () => {
    const p = await novoPedido()
    await acompanhar(p, '552499034081')
    for (const s of ['aguardando_sinal', 'confirmado', 'realizado']) await status(p, s)
    expect((await tipos()).sort()).toEqual(['acompanhar', 'em_preparo', 'entregue', 'saiu_entrega'])
    expect(new Set((await fila()).map((l) => l.phone))).toEqual(new Set(['552499034081']))
  })

  it('recusado e cancelado enfileiram', async () => {
    const a = await pedidoAcompanhado('24999000001')
    const b = await pedidoAcompanhado('24999000002')
    await status(a, 'recusado')
    await status(b, 'cancelado')
    expect((await tipos()).sort()).toEqual(['cancelado', 'recusado'])
  })

  it('voltar e avançar o status não repete', async () => {
    const p = await pedidoAcompanhado()
    for (const s of ['aguardando_sinal', 'confirmado', 'aguardando_sinal', 'confirmado']) await status(p, s)
    expect((await tipos()).filter((k) => k === 'saiu_entrega')).toHaveLength(1)
  })

  it('wa_entregue=off silencia só esse tipo', async () => {
    await ligar('wa_entregue', 'off')
    const p = await pedidoAcompanhado()
    for (const s of ['aguardando_sinal', 'confirmado', 'realizado']) await status(p, s)
    expect((await tipos()).sort()).toEqual(['em_preparo', 'saiu_entrega'])
  })

  it('motoboy recebe no telefone dele; trocar avisa o novo', async () => {
    const [a] = await q("insert into couriers (store_id, name, whatsapp) values ($1, 'Zé', '(24) 98888-0001') returning id", [loja])
    const [b] = await q("insert into couriers (store_id, name, whatsapp) values ($1, 'Jó', '24988880002') returning id", [loja])
    const p = await novoPedido()
    await q('update bookings set courier_id = $2 where id = $1', [p, a.id])
    await q('update bookings set courier_id = $2 where id = $1', [p, b.id])
    const moto = (await fila()).filter((l) => l.kind === 'motoboy').map((l) => l.phone).sort()
    expect(moto).toEqual(['5524988880001', '5524988880002'])
  })

  it('cancelar descarta o que ainda não saiu', async () => {
    const p = await pedidoAcompanhado()
    await status(p, 'aguardando_sinal')
    await status(p, 'cancelado')
    expect((await fila()).map((l) => `${l.kind}:${l.status}`).sort()).toEqual(['cancelado:pendente', 'em_preparo:ignorada'])
  })

  it('motoboy sem telefone não enfileira', async () => {
    const [a] = await q("insert into couriers (store_id, name) values ($1, 'Zé') returning id", [loja])
    const p = await novoPedido()
    await q('update bookings set courier_id = $2 where id = $1', [p, a.id])
    expect(await fila()).toEqual([])
  })

  it('se net.http_post falhar, o status muda mesmo assim', async () => {
    const p = await pedidoAcompanhado()
    await db.exec('alter function net.http_post(text, jsonb, jsonb, int) rename to http_post_ok')
    try {
      await expect(status(p, 'aguardando_sinal')).resolves.toBeTruthy()
    } finally {
      await db.exec('alter function net.http_post_ok(text, jsonb, jsonb, int) rename to http_post')
    }
  })
})

describe('reserva e conclusão', () => {
  // um lote grande e lento passaria dos 5 min e outra execução mandaria de novo o que ainda não saiu
  it('cada execução leva no máximo 5 avisos', async () => {
    await enfileirar(7)
    expect(await reservar()).toHaveLength(5)
    expect(await reservar()).toHaveLength(2)
  })

  it('o cutucão espera a função terminar o lote (o padrão do pg_net são 5 s)', async () => {
    await acompanhar(await novoPedido())
    const [{ timeout }] = await q("select timeout from net.log where body = '{}'::jsonb")
    expect(timeout).toBeGreaterThanOrEqual(150000)
  })

  it('reservar não devolve a mesma linha duas vezes', async () => {
    await enfileirar()
    const um = await reservar()
    expect(um).toHaveLength(1)
    expect(um[0]).toMatchObject({ status: 'enviando', attempts: 1 })
    expect(await reservar()).toEqual([])
  })

  it('reserva parada há mais de 5 min volta para a fila', async () => {
    await enfileirar()
    await reservar()
    await q("update whatsapp_outbox set locked_at = now() - interval '6 minutes'")
    expect(await reservar()).toHaveLength(1)
  })

  it('pendente com mais de 2h vira ignorada', async () => {
    await enfileirar()
    await q("update whatsapp_outbox set created_at = now() - interval '3 hours'")
    expect(await reservar()).toEqual([])
    expect((await fila())[0].status).toBe('ignorada')
  })

  it('falha volta para pendente e vira erro na 5ª', async () => {
    await enfileirar()
    for (let n = 1; n <= 5; n++) {
      const [l] = await reservar()
      await q("select whatsapp_concluir($1, false, 'fora do ar')", [l.id])
      expect((await fila())[0]).toMatchObject({ status: n < 5 ? 'pendente' : 'erro', attempts: n })
      expect(await reservar()).toEqual([]) // espera antes de tentar de novo
      await q("update whatsapp_outbox set locked_at = now() - interval '25 minutes'")
    }
  })

  it('falha definitiva vira erro na 1ª; sucesso marca enviada', async () => {
    await enfileirar(2)
    const [a, b] = await reservar()
    await q("select whatsapp_concluir($1, false, 'sem WhatsApp', true)", [a.id])
    await q('select whatsapp_concluir($1, true)', [b.id])
    expect((await q('select status from whatsapp_outbox where id = $1', [a.id]))[0].status).toBe('erro')
    const [ok] = await q('select status, sent_at from whatsapp_outbox where id = $1', [b.id])
    expect(ok.status).toBe('enviada')
    expect(ok.sent_at).not.toBeNull()
  })
})

describe('quem enxerga', () => {
  it('cada loja lê só a sua fila', async () => {
    await enfileirar()
    await como(DONO1)
    expect(await q('select * from whatsapp_outbox')).toHaveLength(1)
    await como(DONO2)
    expect((await q('select * from whatsapp_outbox where store_id = $1', [loja]))).toEqual([])
    expect(outra).toBeTruthy()
  })

  it('anon e authenticated não reservam, concluem nem cutucam', async () => {
    for (const papel of ['anon', 'authenticated']) {
      await como(DONO1, papel)
      await expect(reservar()).rejects.toThrow(/permission denied/)
      await expect(q('select whatsapp_cutucar()')).rejects.toThrow(/permission denied/)
      await expect(q("select whatsapp_concluir(gen_random_uuid(), true)")).rejects.toThrow(/permission denied/)
      await expect(q("select whatsapp_acompanhar(gen_random_uuid(), 'ABC123', '5524999034081')")).rejects.toThrow(/permission denied/)
    }
  })
})
