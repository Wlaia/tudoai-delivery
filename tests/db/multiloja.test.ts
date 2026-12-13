// Banco com TODAS as migrations, instalado do zero, com duas lojas.
import { PGlite } from '@electric-sql/pglite'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { instalarBanco, sql } from './instalar'

const DONO1 = '11111111-1111-1111-1111-111111111111'
const DONO2 = '22222222-2222-2222-2222-222222222222'
let db: PGlite
let loja1: string
let loja2: string

const q = async <T = any>(s: string, p: unknown[] = []) => (await db.query<T>(s, p)).rows
const como = (role: 'anon' | 'authenticated' | null, uid = '') =>
  db.exec(`reset role; select set_config('request.uid', '${uid}', false); ${role ? `set role ${role};` : ''}`)

beforeAll(async () => {
  db = await instalarBanco()
  await db.exec('grant all on all tables in schema public to anon, authenticated; revoke all on push_config from anon, authenticated')
  await db.exec(`
    insert into auth.users values ('${DONO1}', 'um@exemplo.com'), ('${DONO2}', 'dono@exemplo.com');
    insert into store_members (store_id, user_id, role) select id, '${DONO1}', 'owner' from stores where slug = 'tudoai';
    insert into push_config values ('function_url', 'http://funcao'), ('push_secret', 'segredo');`)
  await db.exec(sql('novo_cliente.sql'))
  await db.exec("delete from settings where key in ('opens_at', 'closes_at')")
  loja1 = (await q(`select id from stores where slug = 'tudoai'`))[0].id
  loja2 = (await q(`select id from stores where slug = 'lanchonete-exemplo'`))[0].id
  await q(`insert into items (store_id, category_id, name, price, stock)
           select $1, id, 'X-Tudo', 30, 50 from categories where store_id = $1 and slug = 'lanches'`, [loja2])
  await q(`update items set stock = 50 where store_id = $1`, [loja1])
})

beforeEach(async () => {
  await como(null)
  await db.exec(`delete from net.log; delete from bookings; delete from push_subscriptions; delete from settings where key like 'notif%'`)
})

const pedir = async (loja: string) => {
  await como(null)
  const [item] = await q(`select id from items where store_id = $1 and price >= 20 order by name limit 1`, [loja])
  await como('anon')
  await q(`select create_booking('Maria Souza', '24999034081', null, null, 'Rua A, 10', null, null, '', $1::jsonb, '', $2)`,
    [JSON.stringify([{ item_id: item.id, qty: 1 }]), loja])
  await como(null)
}
const ajustar = (loja: string, key: string, value: string) =>
  q(`insert into settings (store_id, key, value) values ($1, $2, $3)`, [loja, key, value])
const enviados = async () => (await q<{ body: any }>('select body from net.log')).map((r) => r.body)
const inscrever = (loja: string, endpoint = 'aparelho-1') =>
  q(`insert into push_subscriptions (store_id, endpoint, p256dh, auth) values ($1, $2, 'p', 'a')
     on conflict (store_id, endpoint) do update set p256dh = excluded.p256dh`, [loja, endpoint])

describe('instalação do zero', () => {
  it('o seed roda depois de todas as migrations e cai na loja padrão', async () => {
    expect((await q('select count(*)::int n from categories where store_id = $1', [loja1]))[0].n).toBe(5)
    expect((await q('select count(*)::int n from delivery_zones where store_id = $1', [loja1]))[0].n).toBe(5)
  })

  it('o seed não deixa a loja padrão como valor implícito de store_id', async () => {
    await expect(q(`insert into gallery (path) values ('solta.jpg')`)).rejects.toThrow(/store_id/)
  })
})

describe('aparelhos inscritos', () => {
  it('o mesmo aparelho pode receber avisos de duas lojas, sem um tomar o lugar do outro', async () => {
    await q(`insert into store_members (store_id, user_id) values ($1, $2) on conflict do nothing`, [loja2, DONO1])
    await como('authenticated', DONO1)
    await inscrever(loja1)
    await inscrever(loja2)
    await inscrever(loja1)
    expect((await q('select count(*)::int n from push_subscriptions'))[0].n).toBe(2)
    await como(null)
    await q(`delete from store_members where store_id = $1 and user_id = $2`, [loja2, DONO1])
  })

  it('dono de uma loja não se inscreve para os avisos de outra', async () => {
    await como('authenticated', DONO2)
    await expect(inscrever(loja1)).rejects.toThrow(/row-level security/)
  })
})

describe('avisos separados por loja', () => {
  it('pedido novo avisa mesmo com as duas lojas configuradas, levando a loja e o link dela', async () => {
    await ajustar(loja1, 'notif_nova', 'on')
    await ajustar(loja2, 'notif_nova', 'on')
    await pedir(loja2)
    const [aviso, ...resto] = await enviados()
    expect(resto).toEqual([])
    expect(aviso.store_id).toBe(loja2)
    expect(aviso.url).toBe(`/l/lanchonete-exemplo/admin/pedidos/${aviso.booking_id}`)
  })

  it('desligar o aviso numa loja não desliga na outra', async () => {
    await ajustar(loja1, 'notif_nova', 'off')
    await pedir(loja1)
    await pedir(loja2)
    expect((await enviados()).map((a) => a.store_id)).toEqual([loja2])
  })

  const meioDia = async () => (await q(`select to_char((now() at time zone 'America/Sao_Paulo')::date, 'YYYY-MM-DD') || ' 12:00' t`))[0].t
  const envelhecer = () => db.exec(`delete from net.log; update bookings set created_at = now() - interval '3 days', event_date = event_date + 1`)

  it('lembretes respeitam o liga/desliga de cada loja', async () => {
    await pedir(loja1)
    await pedir(loja2)
    await envelhecer()
    await ajustar(loja1, 'notif_sem_resposta', 'off')
    await ajustar(loja2, 'notif_sem_resposta', 'on')
    const linhas = await q('select * from notificacoes_do_dia($1::timestamp::date)', [await meioDia()])
    expect(linhas.map((l) => l.store_id)).toEqual([loja2])
    expect(linhas[0].url).toBe(`/l/lanchonete-exemplo/admin/pedidos/${linhas[0].booking_id}`)
  })

  it('cada loja recebe lembretes a partir do horário que escolheu', async () => {
    await pedir(loja1)
    await pedir(loja2)
    await envelhecer()
    await ajustar(loja1, 'notif_hora', '15')
    await ajustar(loja2, 'notif_hora', '9')
    const [{ n }] = await q('select enviar_notificacoes($1::timestamp) n', [await meioDia()])
    expect(n).toBe(1)
    expect((await enviados()).map((a) => a.store_id)).toEqual([loja2])
  })

  it('o público não chama as funções internas de aviso', async () => {
    await como('anon')
    await expect(q('select enviar_notificacoes()')).rejects.toThrow(/permission denied/)
    await expect(q('select * from notificacoes_do_dia(current_date)')).rejects.toThrow(/permission denied/)
  })
})
