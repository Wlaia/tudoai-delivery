// Uma loja não mexe na outra, e o público não despeja pedidos sem limite.
import { PGlite } from '@electric-sql/pglite'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { instalarBanco } from './instalar'

const DONO1 = '11111111-1111-1111-1111-111111111111'
const DONO2 = '22222222-2222-2222-2222-222222222222'
let db: PGlite
let loja1: string, loja2: string, item1: string, item2: string

const q = async <T = any>(s: string, p: unknown[] = []) => (await db.query<T>(s, p)).rows
const como = (role: 'anon' | 'authenticated' | null, uid = '') =>
  db.exec(`reset role; select set_config('request.uid', '${uid}', false); ${role ? `set role ${role};` : ''}`)

beforeAll(async () => {
  db = await instalarBanco()
  await db.exec('grant all on all tables in schema public to anon, authenticated; revoke all on push_config from anon, authenticated')
  await db.exec(`insert into auth.users values ('${DONO1}', 'um@exemplo.com'), ('${DONO2}', 'dois@exemplo.com')`)
  loja1 = (await q(`select id from stores where slug = 'tudoai'`))[0].id
  loja2 = (await q(`insert into stores (slug, name, min_order, free_delivery_from) values ('outra', 'Outra', 0, 0) returning id`))[0].id
  await q(`insert into store_members (store_id, user_id, role) values ($1, $2, 'owner'), ($3, $4, 'staff')`, [loja1, DONO1, loja2, DONO2])
  await q(`update stores set min_order = 0 where id = $1`, [loja1])
  item1 = (await q(`select id from items where store_id = $1 and active and price_mode = 'fixo' and choice_groups = '[]' and min_qty = 1 order by name limit 1`, [loja1]))[0].id
  const cat = (await q(`insert into categories (store_id, slug, name) values ($1, 'geral', 'Geral') returning id`, [loja2]))[0].id
  item2 = (await q(`insert into items (store_id, category_id, name, price, stock) values ($1, $2, 'Gelo', 10, 50) returning id`, [loja2, cat]))[0].id
  await q(`update items set stock = 500 where store_id = $1`, [loja1])
})

beforeEach(async () => {
  await como(null)
  await db.exec('delete from bookings; delete from blocked_dates; delete from customers')
})

let n = 0
const fone = () => `249${String(90000000 + n++)}`
const pedir = async (whats = fone(), linhas: unknown[] = [{ item_id: item1, qty: 1 }]) => {
  await como('anon')
  try {
    return (await q(`select create_booking('Maria Souza', $1, null, null, 'Rua A, 10', null, null, '', $2::jsonb, '', $3) t`,
      [whats, JSON.stringify(linhas), loja1]))[0].t as string
  } finally { await como(null) }
}
const hoje = async () => (await q<{ d: string }>(`select (now() at time zone 'America/Sao_Paulo')::date::text d`))[0].d
const dono2 = async <T>(f: () => Promise<T>) => { await como('authenticated', DONO2); try { return await f() } finally { await como(null) } }

describe('isolamento entre lojas', () => {
  it('bloquear a data inteira só fecha a própria loja', async () => {
    const dia = await hoje()
    await dono2(() => q('insert into blocked_dates (store_id, day) values ($1, $2)', [loja2, dia]))
    await expect(pedir()).resolves.toBeTruthy()
    expect((await q('select available from availability_for_date($1, $2) where item_id = $3', [dia, loja2, item2]))[0].available).toBe(0)
  })

  it('não bloqueia o produto de outra loja', async () => {
    const dia = await hoje()
    await expect(dono2(() => q('insert into blocked_dates (store_id, day, item_id) values ($1, $2, $3)', [loja2, dia, item1])))
      .rejects.toThrow(/outra_loja/)
  })

  it('pacote não recebe produto de outra loja', async () => {
    const pac = (await q(`insert into packages (store_id, name, price) values ($1, 'Combo', 1) returning id`, [loja2]))[0].id
    await expect(dono2(() => q('insert into package_items (package_id, item_id, qty) values ($1, $2, 1)', [pac, item1])))
      .rejects.toThrow(/outra_loja/)
    await expect(dono2(() => q('insert into package_items (package_id, item_id, qty) values ($1, $2, 1)', [pac, item2])))
      .resolves.toBeTruthy()
  })

  it('item de pedido não aponta para produto de outra loja', async () => {
    const c = (await q(`insert into customers (store_id, name, whatsapp) values ($1, 'x', '1') returning id`, [loja2]))[0].id
    const b = (await q(`insert into bookings (store_id, token, customer_id, event_date, event_time, address) values ($1, 'tok-x', $2, current_date, '12:00', 'r') returning id`, [loja2, c]))[0].id
    await expect(dono2(() => q(`insert into booking_items (booking_id, item_id, name, qty, unit_price) values ($1, $2, 'x', 1, 1)`, [b, item1])))
      .rejects.toThrow(/outra_loja/)
  })

  it('produto não entra em categoria de outra loja', async () => {
    const cat1 = (await q('select id from categories where store_id = $1 limit 1', [loja1]))[0].id
    await expect(dono2(() => q('update items set category_id = $1 where id = $2', [cat1, item2]))).rejects.toThrow(/outra_loja/)
  })

  it('pedido não usa cliente de outra loja', async () => {
    const c = (await q(`insert into customers (store_id, name, whatsapp) values ($1, 'x', '1') returning id`, [loja1]))[0].id
    await expect(dono2(() => q(`insert into bookings (store_id, token, customer_id, event_date, event_time, address) values ($1, 'tok-y', $2, current_date, '12:00', 'r')`, [loja2, c])))
      .rejects.toThrow(/outra_loja/)
  })
})

describe('configuração da loja', () => {
  it.each([['slug', "'novo'"], ['custom_domain', "'x.exemplo'"], ['active', 'false']])('membro da loja não altera %s', async (col, valor) => {
    await expect(dono2(() => q(`update stores set ${col} = ${valor} where id = $1`, [loja2]))).rejects.toThrow(/campo_restrito/)
  })

  it('membro continua alterando o resto', async () => {
    await dono2(() => q('update stores set min_order = 15 where id = $1', [loja2]))
    expect(Number((await q('select min_order from stores where id = $1', [loja2]))[0].min_order)).toBe(15)
  })
})

describe('limites contra pedidos falsos', () => {
  it('o mesmo WhatsApp faz 8 pedidos em 10 minutos; o 9º é recusado', async () => {
    for (let i = 0; i < 8; i++) await pedir('24999034081')
    await expect(pedir('(24) 99903-4081')).rejects.toThrow(/muitos_pedidos/)
    await expect(pedir()).resolves.toBeTruthy()
  })

  it('depois dos 10 minutos volta a aceitar, até 20 por dia', async () => {
    for (let i = 0; i < 20; i++) {
      await pedir('24999034081')
      await db.exec(`update bookings set created_at = created_at - interval '11 minutes'`)
    }
    await expect(pedir('24999034081')).rejects.toThrow(/muitos_pedidos/)
  })

  it('a loja recebe no máximo 100 pedidos em 10 minutos', async () => {
    for (let i = 0; i < 100; i++) await pedir()
    await expect(pedir()).rejects.toThrow(/muitos_pedidos/)
  })

  it('pedido com mais de 60 linhas é recusado', async () => {
    await expect(pedir(fone(), Array(61).fill({ item_id: item1, qty: 1 }))).rejects.toThrow(/pedido_grande/)
    await expect(pedir(fone(), Array(60).fill({ item_id: item1, qty: 1 }))).resolves.toBeTruthy()
  })

  it('a própria loja lançando pedidos não é limitada', async () => {
    await como('authenticated', DONO1)
    for (let i = 0; i < 6; i++) {
      await q(`select create_booking('Balcão', '24999034081', null, null, 'Rua A, 10', null, null, '', $1::jsonb, '', $2)`,
        [JSON.stringify([{ item_id: item1, qty: 1 }]), loja1])
    }
  })
})
