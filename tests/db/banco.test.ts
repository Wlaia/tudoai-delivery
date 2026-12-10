import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'

const sql = (f: string) => readFileSync(new URL(`../../supabase/${f}`, import.meta.url), 'utf8')
const ADMIN = '11111111-1111-1111-1111-111111111111'
let db: PGlite

const as = async (role: 'anon' | 'authenticated', uid: string | null = null) => {
  await db.exec(`reset role; select set_config('request.uid', '${uid ?? ''}', false); set role ${role};`)
}
const book = (date: string, items: unknown, name = 'Maria Souza') =>
  db.query<{ create_booking: string }>(
    'select create_booking($1,$2,$3,$4,$5,null,30,$6,$7::jsonb) as t',
    [name, '24999034081', date, '14:00', 'Rua A, 10', '', JSON.stringify(items)],
  )
const day = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10)

beforeAll(async () => {
  db = new PGlite()
  await db.exec(`
    create role anon nologin; create role authenticated nologin;
    create schema auth;
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated;`)
  // 0004_storage.sql usa o schema storage do Supabase: não roda aqui
  await db.exec('alter default privileges in schema public grant execute on functions to anon, authenticated')
  for (const f of ['migrations/0001_schema.sql', 'migrations/0002_funcoes.sql', 'migrations/0003_rls.sql', 'migrations/0005_pix.sql', 'migrations/0006_endurecer_funcoes.sql', 'migrations/0008_opcoes.sql', 'migrations/0009_capa_e_destaque.sql', 'migrations/0010_notificacoes.sql', 'migrations/0011_valor_total.sql', 'migrations/0012_fuso_pedido.sql', 'migrations/0013_limite_por_tamanho.sql', 'migrations/0014_preco_por_pessoa.sql', 'migrations/0015_sinal_buffet.sql', 'seed.sql'])
    await db.exec(sql(f))
  // o Supabase concede isso por padrão; o RLS é que restringe
  await db.exec('grant all on all tables in schema public to anon, authenticated')
  await db.exec(`insert into admins values ('${ADMIN}')`)
})

const itemId = async (like: string) =>
  (await db.query<{ id: string }>(`select id from items where name like '${like}%'`)).rows[0].id

describe('banco', () => {
  it('galeria: o público vê as fotos, mas não envia nem apaga', async () => {
    await db.exec("reset role; insert into gallery (path) values ('itens/festa.jpg')")
    await as('anon')
    expect((await db.query('select path from gallery')).rows).toEqual([{ path: 'itens/festa.jpg' }])
    await expect(db.query("insert into gallery (path) values ('intruso.jpg')")).rejects.toThrow(/row-level security/)
    await db.query('delete from gallery')
    expect((await db.query('select * from gallery')).rows.length).toBe(1)
  })

  it('item nasce sem destaque e o público lê a marcação', async () => {
    await db.exec("reset role; update items set featured = true where name like 'Plataforma%'")
    await as('anon')
    const r = await db.query<{ featured: boolean; n: number }>("select featured, (select count(*)::int from items where featured) as n from items where name like 'Plataforma%'")
    expect(r.rows[0]).toEqual({ featured: true, n: 1 })
  })

  it('categoria guarda a foto de capa e o público lê', async () => {
    await db.exec("reset role; update categories set cover = 'itens/capa.jpg' where slug = 'buffet'")
    await as('anon')
    const r = await db.query<{ cover: string }>("select cover from categories where slug = 'buffet'")
    expect(r.rows[0].cover).toBe('itens/capa.jpg')
  })

  it('público lê catálogo mas não pedidos', async () => {
    await as('anon')
    expect((await db.query('select * from items')).rows.length).toBeGreaterThan(0)
    expect((await db.query('select * from bookings')).rows.length).toBe(0)
    expect((await db.query('select * from settings where key = \'pix_key\'')).rows.length).toBe(0)
  })

  it('cria pré-reserva, calcula total e consulta pelo token', async () => {
    await as('anon')
    const id = await itemId('Plataforma 360')
    const { rows } = await book(day(10), [{ item_id: id, qty: 1 }])
    const t = (rows[0] as any).t
    const r = await db.query<{ j: any }>('select get_booking_by_token($1) as j', [t])
    expect(r.rows[0].j.status).toBe('pendente')
    expect(Number(r.rows[0].j.total)).toBe(100)
    expect(Number(r.rows[0].j.deposit_amount)).toBe(30)
  })

  it('bloqueia reserva dupla quando o estoque acaba', async () => {
    const id = await itemId('Carretinha')
    const d = day(20)
    await as('anon')
    const a = (await book(d, [{ item_id: id, qty: 1 }])).rows[0] as any
    const b = (await book(d, [{ item_id: id, qty: 1 }], 'Joana Lima')).rows[0] as any
    // pendente não segura estoque; aceitar a primeira segura
    await as('authenticated', ADMIN)
    await db.query(`update bookings set status='aguardando_sinal' where token=$1`, [a.t])
    // aceitar a segunda deve falhar
    await expect(db.query(`update bookings set status='aguardando_sinal' where token=$1`, [b.t]))
      .rejects.toThrow(/indisponivel/)
    // e uma nova pré-reserva no mesmo dia também
    await as('anon')
    await expect(book(d, [{ item_id: id, qty: 1 }], 'Ana Paula')).rejects.toThrow(/indisponivel/)
    const av = await db.query<{ available: number }>('select available from availability_for_date($1) a where a.item_id=$2', [d, id])
    expect(av.rows[0].available).toBe(0)
  })

  it('rejeita data passada, whatsapp inválido e honeypot', async () => {
    await as('anon')
    const id = await itemId('Plataforma 360')
    await expect(book(day(-1), [{ item_id: id, qty: 1 }])).rejects.toThrow(/data_invalida/)
    await expect(db.query('select create_booking($1,$2,$3,$4,$5,null,1,$6,$7::jsonb)',
      ['Maria', '123', day(5), '10:00', 'Rua', '', JSON.stringify([{ item_id: id, qty: 1 }])])).rejects.toThrow(/whatsapp_invalido/)
    await expect(db.query('select create_booking($1,$2,$3,$4,$5,null,1,$6,$7::jsonb,$8)',
      ['Maria', '24999034081', day(5), '10:00', 'Rua', '', JSON.stringify([{ item_id: id, qty: 1 }]), 'robo'])).rejects.toThrow(/invalido/)
  })

  it('pix_key só aparece depois de aceito; histórico é gravado', async () => {
    await as('anon')
    const id = await itemId('Futebol')
    const t = ((await book(day(30), [{ item_id: id, qty: 1 }])).rows[0] as any).t
    expect(((await db.query<{ j: any }>('select get_booking_by_token($1) as j', [t])).rows[0].j.pix_key)).toBeNull()
    await as('authenticated', ADMIN)
    await db.query(`update settings set value='chave@pix' where key='pix_key'`)
    await db.query(`update bookings set status='aguardando_sinal' where token=$1`, [t])
    await as('anon')
    expect(((await db.query<{ j: any }>('select get_booking_by_token($1) as j', [t])).rows[0].j.pix_key)).toBe('chave@pix')
    await as('authenticated', ADMIN)
    const ev = await db.query(`select to_status from booking_events e join bookings b on b.id=e.booking_id where b.token=$1 order by e.created_at`, [t])
    expect(ev.rows.map((r: any) => r.to_status)).toEqual(['pendente', 'aguardando_sinal'])
  })
  it('só o admin altera pedidos e bloqueia datas; bloqueio zera a disponibilidade', async () => {
    const id = await itemId('Plataforma 360')
    const d = day(40)
    await as('anon')
    const t = ((await book(d, [{ item_id: id, qty: 1 }])).rows[0] as any).t
    // anon não consegue alterar (RLS filtra a linha: 0 linhas afetadas)
    const r = await db.query(`update bookings set status='confirmado' where token=$1`, [t])
    expect(r.affectedRows).toBe(0)
    await expect(db.query(`insert into blocked_dates (day) values ($1)`, [d])).rejects.toThrow()
    await as('authenticated', ADMIN)
    await db.query(`insert into blocked_dates (day, item_id, reason) values ($1,$2,'manutenção')`, [d, id])
    await as('anon')
    const av = await db.query<{ available: number }>('select available from availability_for_date($1) a where a.item_id=$2', [d, id])
    expect(av.rows[0].available).toBe(0)
    await expect(book(d, [{ item_id: id, qty: 1 }], 'Carla Dias')).rejects.toThrow(/indisponivel/)
  })

  it('marcar sinal recebido e confirmar grava o histórico', async () => {
    const id = await itemId('Futebol')
    await as('anon')
    const t = ((await book(day(50), [{ item_id: id, qty: 1 }])).rows[0] as any).t
    await as('authenticated', ADMIN)
    await db.query(`update bookings set status='aguardando_sinal' where token=$1`, [t])
    await db.query(`update bookings set deposit_paid=true, deposit_paid_at=now(), status='confirmado' where token=$1`, [t])
    const ev = await db.query(`select to_status from booking_events e join bookings b on b.id=e.booking_id where b.token=$1 order by e.created_at, e.id`, [t])
    expect(ev.rows.map((r: any) => r.to_status)).toEqual(['pendente', 'aguardando_sinal', 'confirmado'])
  })

  it('funções internas não são chamáveis pelo público (anon)', async () => {
    await as('anon')
    await expect(db.query(`select reserved_qty(gen_random_uuid(), current_date)`)).rejects.toThrow(/permission denied/)
    await expect(db.query(`select assert_booking_available(gen_random_uuid())`)).rejects.toThrow(/permission denied/)
    // as públicas continuam funcionando
    expect((await db.query(`select * from availability_for_date(current_date + 1)`)).rows.length).toBeGreaterThan(0)
  })

  it('regras do produto: o banco calcula o preço e confere as escolhas', async () => {
    await as('authenticated', ADMIN)
    const buffet = await itemId('Buffet infantil'), salgados = await itemId('Salgados'), bolo = await itemId('Bolo decorado')
    const faixas = [[30, 4900], [100, 7800], [50, 5800], [250, 14400]].map(([people, price]) => ({ label: '', people, price }))
    await db.query(`update items set price_mode='pessoas', min_people=30, price_table=$2::jsonb where id=$1`, [buffet, JSON.stringify(faixas)])
    await db.query(`update items set choice_groups=$2::jsonb where id=$1`, [salgados, JSON.stringify([
      { name: 'Sabores', min: 1, max: 4, per_unit: true, options: ['Coxinha', 'Kibe', 'Risole', 'Empada', 'Pastel'] }])])
    await db.query(`update items set price_mode='tamanho', price_table=$2::jsonb where id=$1`, [bolo, JSON.stringify([{ label: '2 kg', people: null, price: 170 }])])

    await as('anon')
    const ver = async (t: string) => (await db.query<{ j: any }>('select get_booking_by_token($1) as j', [t])).rows[0].j
    const pedir = async (d: number, linha: object) => ver(((await book(day(d), [linha])).rows[0] as any).t)
    const a = await pedir(60, { item_id: buffet, qty: 1, people: 80, price: 1 })
    expect([Number(a.total), a.items[0].details]).toEqual([7800, '80 pessoas'])
    const b = await pedir(61, { item_id: salgados, qty: 2, choices: { Sabores: ['Kibe', 'Coxinha'] } })
    expect([Number(b.total), b.items[0].details]).toEqual([200, 'Sabores: Coxinha, Kibe'])
    const c = await pedir(62, { item_id: bolo, qty: 1, size: '2 kg' })
    expect([Number(c.total), c.items[0].details]).toEqual([170, 'Tamanho: 2 kg'])

    for (const people of [29, 251, 80.5, 'oitenta', undefined])
      await expect(pedir(63, { item_id: buffet, qty: 1, people })).rejects.toThrow(/pessoas_invalidas/)
    await expect(pedir(63, { item_id: buffet, qty: 2, people: 80 })).rejects.toThrow(/quantidade_invalida/)
    for (const choices of [undefined, { Sabores: ['Pizza'] }, { Sabores: ['Kibe', 'Kibe'] }, { Sabores: 'Kibe' }, { Outro: ['x'] },
      { Sabores: ['Coxinha', 'Kibe', 'Risole', 'Empada', 'Pastel'] }])
      await expect(pedir(63, { item_id: salgados, qty: 1, choices })).rejects.toThrow(/escolha_invalida/)
    await expect(pedir(63, { item_id: bolo, qty: 1, size: '9 kg' })).rejects.toThrow(/tamanho_invalido/)
    await as('authenticated', ADMIN)
    await db.query(`update items set min_qty=3 where id=$1`, [salgados])
    await as('anon')
    await expect(pedir(63, { item_id: salgados, qty: 2, choices: { Sabores: ['Kibe'] } })).rejects.toThrow(/quantidade_minima/)
  })

  it('opção que soma valor entra no preço calculado pelo banco', async () => {
    await as('authenticated', ADMIN)
    const bolo = await itemId('Bolo de morango')
    await db.query(`update items set choice_groups=$2::jsonb where id=$1`, [bolo, JSON.stringify([
      { name: 'Decoração', min: 0, max: 2, per_unit: false, options: ['Topo', 'Morangos'], extras: { Topo: 35 } }])])
    await as('anon')
    const t = ((await book(day(70), [{ item_id: bolo, qty: 2, choices: { 'Decoração': ['Topo', 'Morangos'] }, extras: { Topo: -500 } }])).rows[0] as any).t
    const j = (await db.query<{ j: any }>('select get_booking_by_token($1) as j', [t])).rows[0].j
    expect([Number(j.total), Number(j.items[0].unit_price)]).toEqual([270, 135])
  })
})

describe('notificações', () => {
  const pedido = async (dias: number) => {
    await as('anon')
    const token = ((await book(day(dias), [{ item_id: await itemId('Plataforma'), qty: 1 }], 'Joana Lima')).rows[0] as any).t
    await db.exec('reset role')
    return (await db.query<{ id: string; event_date: string }>('select id, event_date::text from bookings where token=$1', [token])).rows[0]
  }
  const hoje = async (mais = 0) => (await db.query<{ d: string }>(`select ((now() at time zone 'America/Sao_Paulo')::date + ${mais})::text d`)).rows[0].d
  const antes = (data: string, n: number) => new Date(Date.parse(data) - n * 864e5).toISOString().slice(0, 10)
  const avisos = async (id: string, dia: string) => {
    await db.exec('reset role')
    return (await db.query<{ kind: string }>('select kind from notificacoes_do_dia($1) where booking_id=$2 order by kind', [dia, id])).rows.map((r) => r.kind)
  }

  const valores = async (id: string) => (await db.query<{ s: boolean }>('select deposit_amount = total as s from bookings where id=$1', [id])).rows[0].s

  it('festa para amanhã cobra o valor total, desde o pedido até o aviso', async () => {
    await as('anon')
    const token = ((await book(await db.query<{ d: string }>("select ((now() at time zone 'America/Sao_Paulo')::date + 1)::text d").then((r) => r.rows[0].d), [{ item_id: await itemId('Plataforma'), qty: 1 }], 'Ana Reis')).rows[0] as any).t
    await db.exec('reset role')
    const id = (await db.query<{ id: string }>('select id from bookings where token=$1', [token])).rows[0].id
    expect(await valores(id)).toBe(true)
    await db.query("update bookings set status='aguardando_sinal' where id=$1", [id])
    expect(await valores(id)).toBe(true)
    expect(await avisos(id, await hoje())).toEqual(['saldo'])
  })

  it('festa longe cobra só o sinal; se chegar a véspera sem pagar, passa a cobrar o total', async () => {
    const p = await pedido(220)
    await db.query("update bookings set status='aguardando_sinal' where id=$1", [p.id])
    expect(await valores(p.id)).toBe(false)
    await db.query("update bookings set event_date=(now() at time zone 'America/Sao_Paulo')::date + 1 where id=$1", [p.id])
    await db.exec('select aplicar_valor_total()')
    expect(await valores(p.id)).toBe(true)
  })

  it('pedido sem resposta e sinal atrasado', async () => {
    const p = await pedido(200)
    expect(await avisos(p.id, await hoje())).toEqual([])
    expect(await avisos(p.id, await hoje(1))).toEqual(['sem_resposta'])
    await db.query("update bookings set status='aguardando_sinal' where id=$1", [p.id])
    expect(await avisos(p.id, await hoje(1))).toEqual([])
    expect(await avisos(p.id, await hoje(2))).toEqual(['sinal'])
  })

  it('saldo, véspera e pós-festa; saldo recebido para de cobrar; dá para desligar e não repete', async () => {
    const p = await pedido(210)
    await db.query("update bookings set status='aguardando_sinal' where id=$1", [p.id])
    await db.query("update bookings set status='confirmado', deposit_paid=true where id=$1", [p.id])
    const vespera = antes(p.event_date, 1)
    expect(await avisos(p.id, vespera)).toEqual(['saldo', 'vespera'])
    expect(await avisos(p.id, antes(p.event_date, -1))).toEqual(['pos'])
    await db.query('update bookings set balance_paid=true where id=$1', [p.id])
    expect(await avisos(p.id, vespera)).toEqual(['vespera'])
    await db.exec("insert into settings values ('notif_vespera', 'off', false)")
    expect(await avisos(p.id, vespera)).toEqual([])
    await db.exec("delete from settings where key='notif_vespera'")
    await db.query("insert into notification_log (booking_id, kind) values ($1, 'vespera')", [p.id])
    expect(await avisos(p.id, vespera)).toEqual([])
  })

  it('público não consulta os avisos nem o registro de envio', async () => {
    await as('anon')
    await expect(db.query('select * from notificacoes_do_dia(current_date)')).rejects.toThrow(/permission denied/)
    expect((await db.query('select * from notification_log')).rows.length).toBe(0)
  })
})

describe('data mínima do pedido', () => {
  it('vale o dia de São Paulo, mesmo quando o servidor já virou o dia', async () => {
    await db.exec('reset role')
    await db.exec('delete from bookings') // libera o estoque usado nos testes acima
    const amanha = (await db.query<{ d: string }>("select ((now() at time zone 'America/Sao_Paulo')::date + 1)::text d")).rows[0].d
    const plataforma = await itemId('Plataforma')
    await db.exec("set timezone = 'Etc/GMT-14'")
    await as('anon')
    await expect(book(amanha, [{ item_id: plataforma, qty: 1 }], 'Rita Alves')).resolves.toBeTruthy()
    await db.exec('reset role')
    await db.exec('reset timezone')
    const cfg = (await db.query<{ c: string }>("select array_to_string(proconfig, ',') c from pg_proc where proname = 'create_booking'")).rows[0].c
    expect(cfg).toContain('America/Sao_Paulo')
  })
})

describe('limite de opções por tamanho', () => {
  it('o banco aceita até o limite do tamanho e recusa acima', async () => {
    await db.exec('reset role')
    await db.exec('delete from bookings')
    const id = await itemId('Plataforma')
    await db.query(`update items set price_mode='tamanho', price_table='[{"label":"100","price":490},{"label":"200","price":750}]',
      choice_groups='[{"name":"Op","min":1,"max":2,"per_unit":true,"options":["a","b","c"],"max_by_size":{"200":3}}]' where id=$1`, [id])
    await as('anon')
    const pedir = (size: string) => book(day(333), [{ item_id: id, qty: 1, size, choices: { Op: ['a', 'b', 'c'] } }], 'Lia Costa')
    await expect(pedir('100')).rejects.toThrow('escolha_invalida')
    await expect(pedir('200')).resolves.toBeTruthy()
    await db.exec('reset role')
    const cfg = (await db.query<{ c: string }>("select array_to_string(proconfig, ',') c from pg_proc where proname = 'create_booking'")).rows[0].c
    expect(cfg).toContain('America/Sao_Paulo')
  })
})

describe('preço por pessoa', () => {
  it('o banco multiplica pelo número de pessoas e respeita mínimo e máximo', async () => {
    await db.exec('reset role')
    await db.exec('delete from bookings')
    const id = await itemId('Plataforma')
    await db.query(`update items set price_mode='por_pessoa', min_people=30, price_table='[{"label":"","people":250,"price":15}]', choice_groups='[]' where id=$1`, [id])
    await as('anon')
    const pedir = (people: number, d: number) => book(day(d), [{ item_id: id, qty: 1, people }], 'Rui Alves')
    await expect(pedir(29, 340)).rejects.toThrow('pessoas_invalidas')
    await expect(pedir(251, 340)).rejects.toThrow('pessoas_invalidas')
    await expect(pedir(100, 341)).resolves.toBeTruthy()
    await db.exec('reset role')
    const r = (await db.query<{ u: string; d: string }>('select unit_price u, details d from booking_items where item_id = $1', [id])).rows[0]
    expect([Number(r.u), r.d]).toEqual([1500, '100 pessoas'])
  })
})

describe('sinal do buffet', () => {
  it('o banco cobra R$ 500 + percentual do resto, e o total na véspera', async () => {
    await db.exec('reset role')
    await db.exec('delete from bookings')
    const id = await itemId('Plataforma')
    const outro = (await db.query<{ id: string }>("select id from items where id <> $1 and active order by name limit 1", [id])).rows[0].id
    await db.exec("insert into categories (slug, name, sort_order) values ('buffet','Buffet',1) on conflict (slug) do nothing")
    await db.query("update items set price_mode='fixo', price=2000, choice_groups='[]', min_qty=1, category_id=(select id from categories where slug='buffet') where id=$1", [id])
    await db.query("update items set price_mode='fixo', price=300, choice_groups='[]', min_qty=1, stock=5 where id=$1", [outro])
    const pct = Number((await db.query<{ v: string }>("select value v from settings where key='deposit_percent'")).rows[0].v)
    const sinal = async (d: number, ids: string[]) => {
      await db.exec('reset role'); await db.exec('delete from bookings'); await as('anon')
      await book(day(d), ids.map((i) => ({ item_id: i, qty: 1 })), 'Bia Lima')
      await db.exec('reset role')
      return Number((await db.query<{ s: string }>('select deposit_amount s from bookings')).rows[0].s)
    }
    expect(await sinal(350, [id])).toBe(500)
    expect(await sinal(351, [id, outro])).toBe(500 + 300 * pct / 100)
    expect(await sinal(1, [id])).toBe(2000)
    await db.query('update items set price=300 where id=$1', [id])
    expect(await sinal(353, [id])).toBe(300)
    await db.query("update settings set value='0' where key='deposit_buffet'")
    expect(await sinal(354, [id])).toBe(300 * pct / 100)
  })
})
