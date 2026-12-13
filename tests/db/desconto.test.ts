// Cupom e promoção: quem faz a conta é o banco.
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
let taxa: number

const q = async <T = any>(s: string, p: unknown[] = []) => (await db.query<T>(s, p)).rows
const como = (uid: string | null) =>
  db.exec(`reset role; select set_config('request.uid', '${uid ?? ''}', false); ${uid ? 'set role authenticated' : ''};`)

const pedir = async ({ qty = 3, cupom = '', whats = '24999034081', sessao = '', linha }: { qty?: number; cupom?: string; whats?: string; sessao?: string; linha?: object } = {}) => {
  await como(null)
  const [{ t }] = await q(`select create_booking(p_name => 'Maria Souza', p_whatsapp => $1, p_date => null, p_time => null, p_address => 'Rua A, 10',
    p_zone => $2, p_guests => null, p_notes => '', p_items => $3::jsonb, p_store => $4, p_coupon => $5, p_session => $6) t`,
    [whats, zona, JSON.stringify([linha ?? { item_id: item, qty }]), loja, cupom, sessao])
  const [b] = await q('select id, items_total, discount, coupon_code, delivery_fee, total, deposit_amount from bookings where token = $1', [t])
  return { id: b.id as string, token: t as string, itens: Number(b.items_total), desconto: Number(b.discount), cupom: b.coupon_code, taxa: Number(b.delivery_fee), total: Number(b.total), sinal: Number(b.deposit_amount) }
}
const novoCupom = async (campos: Record<string, unknown> = {}) => {
  const c = { store_id: loja, code: 'BEMVINDO10', kind: 'percent', value: 10, min_order: 0, ...campos }
  const k = Object.keys(c)
  return (await q(`insert into coupons (${k.join(',')}) values (${k.map((_, n) => `$${n + 1}`).join(',')}) returning id`, Object.values(c)))[0].id as string
}
const ligar = (v: 'on' | 'off') => q("insert into settings (store_id, key, value, is_public) values ($1, 'descontos_ativo', $2, true) on conflict (store_id, key) do update set value = $2", [loja, v])

beforeAll(async () => {
  db = await instalarBanco()
  await db.exec('grant all on all tables in schema public to anon, authenticated; revoke all on coupons from anon')
  await db.exec(`insert into auth.users values ('${DONO1}', 'um@exemplo.com'), ('${DONO2}', 'dono@exemplo.com');
    insert into store_members (store_id, user_id, role) select id, '${DONO1}', 'owner' from stores where slug = 'tudoai';`)
  await db.exec(sql('novo_cliente.sql'))
  await db.exec("delete from settings where key in ('opens_at', 'closes_at')")
  loja = (await q("select id from stores where slug = 'tudoai'"))[0].id
  outra = (await q("select id from stores where slug = 'lanchonete-exemplo'"))[0].id
  await q('update stores set min_order = 20, free_delivery_from = 80 where id = $1', [loja])
  const [z] = await q('select id, fee from delivery_zones where store_id = $1 and fee > 0 order by fee limit 1', [loja])
  zona = z.id
  taxa = Number(z.fee)
  item = (await q("select id from items where store_id = $1 and price_mode = 'fixo' and min_qty = 1 and price >= 20 and choice_groups = '[]' limit 1", [loja]))[0].id
  await q('update items set stock = 500, price = 30 where id = $1', [item])
})

beforeEach(async () => {
  await como(null)
  await db.exec("delete from bookings; delete from coupons; delete from customer_sessions; delete from customers")
  await q('update items set price = 30, promo_price = null, promo_percent = null, promo_until = null where id = $1', [item])
  await ligar('on')
})

describe('cupom', () => {
  it('percentual desconta os itens, nunca a taxa, e o sinal acompanha', async () => {
    await novoCupom()
    const p = await pedir({ qty: 2, cupom: ' bemvindo10 ' })
    expect([p.itens, p.desconto, p.taxa, p.total]).toEqual([60, 6, taxa, 54 + taxa])
    expect(p.cupom).toBe('BEMVINDO10')
    expect(p.sinal).toBe(p.total) // pedido para hoje cobra o total, já com o desconto
  })

  it('valor em reais nunca passa do valor dos itens', async () => {
    await novoCupom({ kind: 'valor', value: 500 })
    const p = await pedir({ qty: 1, cupom: 'BEMVINDO10' })
    expect([p.desconto, p.total]).toEqual([30, taxa])
  })

  it('a entrega grátis conta os itens antes do cupom', async () => {
    await novoCupom({ value: 50 })
    const p = await pedir({ qty: 3, cupom: 'BEMVINDO10' })
    expect([p.taxa, p.total]).toEqual([0, 45])
  })

  it('recusa cupom inexistente, desligado, vencido, de outra loja ou abaixo do mínimo', async () => {
    await expect(pedir({ cupom: 'NADA' })).rejects.toThrow(/cupom_invalido/)
    await como(null); await novoCupom({ code: 'PARADO', active: false }); await novoCupom({ code: 'VENCIDO', valid_until: '2000-01-01' })
    await novoCupom({ code: 'ALHEIO', store_id: outra }); await novoCupom({ code: 'GRANDE', min_order: 100 })
    for (const c of ['PARADO', 'VENCIDO', 'ALHEIO']) await expect(pedir({ cupom: c })).rejects.toThrow(/cupom_invalido/)
    await expect(pedir({ cupom: 'GRANDE' })).rejects.toThrow(/cupom_minimo/)
  })

  it('respeita o limite de usos; pedido cancelado devolve o uso', async () => {
    await novoCupom({ max_uses: 1 })
    const a = await pedir({ cupom: 'BEMVINDO10' })
    await expect(pedir({ cupom: 'BEMVINDO10', whats: '24988887777' })).rejects.toThrow(/cupom_esgotado/)
    await como(null); await q("update bookings set status = 'cancelado' where id = $1", [a.id])
    expect((await pedir({ cupom: 'BEMVINDO10', whats: '24988887777' })).desconto).toBeGreaterThan(0)
  })

  it('"1 vez por cliente" vale para o WhatsApp, também com a conta logada', async () => {
    await novoCupom({ once_per_customer: true })
    await como(null)
    const [{ r }] = await q("select register_customer($1, 'Maria Souza', '24999034081', '739184') r", [loja])
    await pedir({ cupom: 'BEMVINDO10' })
    await expect(pedir({ cupom: 'BEMVINDO10' })).rejects.toThrow(/cupom_usado/)
    // logada, digitando outro número: a conta continua a mesma
    await expect(pedir({ cupom: 'BEMVINDO10', whats: '24977776666', sessao: r.session })).rejects.toThrow(/cupom_usado/)
    expect((await pedir({ cupom: 'BEMVINDO10', whats: '24988887777' })).desconto).toBeGreaterThan(0)
  })

  it('com os descontos desligados o cupom não vale', async () => {
    await novoCupom()
    await ligar('off')
    await expect(pedir({ cupom: 'BEMVINDO10' })).rejects.toThrow(/cupom_invalido/)
  })

  it('a prévia da sacola responde o desconto sem expor a lista de cupons', async () => {
    await novoCupom({ min_order: 40 })
    await db.exec('set role anon')
    const [{ r }] = await q("select simular_cupom($1, 'bemvindo10', 60) r", [loja])
    expect(r).toEqual({ codigo: 'BEMVINDO10', desconto: 6 })
    await expect(q("select simular_cupom($1, 'bemvindo10', 30)", [loja])).rejects.toThrow(/cupom_minimo/)
    await expect(q('select 1 from coupons')).rejects.toThrow(/permission denied/)
  })

  it('só a própria loja enxerga e cadastra cupons; cupom usado não é apagado', async () => {
    const id = await novoCupom()
    await pedir({ cupom: 'BEMVINDO10' })
    await como(DONO2)
    expect(await q('select 1 from coupons')).toEqual([])
    await expect(novoCupom({ code: 'INTRUSO' })).rejects.toThrow(/row-level security/)
    await como(DONO1)
    await expect(q('delete from coupons where id = $1', [id])).rejects.toThrow(/foreign key/)
  })

  it('o acompanhamento do pedido mostra o desconto', async () => {
    await novoCupom()
    const p = await pedir({ cupom: 'BEMVINDO10' })
    const [{ r }] = await q('select get_booking_by_token($1) r', [p.token])
    expect(Number(r.discount)).toBe(p.desconto)
    expect(r.coupon_code).toBe('BEMVINDO10')
  })
})

describe('promoção no item', () => {
  it('preço promocional vale até a data final e depois volta sozinho', async () => {
    await q("update items set promo_price = 24, promo_until = current_date + 1 where id = $1", [item])
    expect((await pedir({ qty: 2 })).itens).toBe(48)
    await como(null); await q("update items set promo_until = current_date - 2 where id = $1", [item])
    expect((await pedir({ qty: 2 })).itens).toBe(60)
  })

  it('pedido mínimo e entrega grátis usam o preço com promoção', async () => {
    await q('update items set promo_price = 27 where id = $1', [item])
    const p = await pedir({ qty: 3 })
    expect([p.itens, p.taxa]).toEqual([81, 0])
    await como(null); await q('update items set promo_price = 10 where id = $1', [item])
    await expect(pedir({ qty: 1 })).rejects.toThrow(/pedido_minimo/)
  })

  it('soma com o cupom', async () => {
    await q('update items set promo_price = 25 where id = $1', [item])
    await novoCupom()
    expect(await pedir({ qty: 2, cupom: 'BEMVINDO10' })).toMatchObject({ itens: 50, desconto: 5 })
  })

  it('desligado, cobra o preço cheio', async () => {
    await q('update items set promo_price = 25 where id = $1', [item])
    await ligar('off')
    expect((await pedir({ qty: 2 })).itens).toBe(60)
  })

  it('item por tamanho usa a porcentagem, sem mexer nos adicionais', async () => {
    const [i] = await q(`insert into items (store_id, category_id, name, price, price_mode, price_table, choice_groups, stock, promo_percent)
      select store_id, category_id, 'Pizza teste', 40, 'tamanho', '[{"label":"G","people":null,"price":40}]',
        '[{"name":"Borda","min":0,"max":1,"per_unit":false,"options":["Catupiry"],"extras":{"Catupiry":8}}]', 500, 25
      from items where id = $1 returning id`, [item])
    const p = await pedir({ linha: { item_id: i.id, qty: 1, size: 'G', choices: { Borda: ['Catupiry'] } } })
    expect(p.itens).toBe(38) // 40 com 25% = 30, mais 8 de borda
  })
})
