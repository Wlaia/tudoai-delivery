// Motoboy: a taxa da entrega soma quando a loja escolhe quem levou.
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
const novoMotoboy = async (nome: string, l = loja, ativo = true) =>
  (await q('insert into couriers (store_id, name, active) values ($1, $2, $3) returning id', [l, nome, ativo]))[0].id as string
/** Pedido grande o bastante para ganhar entrega grátis. */
const novoPedido = async (bairro: string | null = zona, qty = 10) => {
  await como(null)
  const [{ t }] = await q(`select create_booking('Maria Souza', '24999034081', null, null, 'Rua A, 10', $1, null, '', $2::jsonb, '', $3) t`,
    [bairro, JSON.stringify([{ item_id: item, qty }]), loja])
  const id = (await q('select id from bookings where token = $1', [t]))[0].id as string
  await como(DONO1)
  return id
}
const levar = (pedido: string, motoboy: string | null) =>
  q("update bookings set courier_id = $2, status = 'confirmado' where id = $1", [pedido, motoboy])
const ler = async (id: string) =>
  (await q('select delivery_fee, courier_id, courier_fee, courier_paid_at from bookings where id = $1', [id]))[0]

beforeAll(async () => {
  db = await instalarBanco()
  await db.exec('grant all on all tables in schema public to anon, authenticated; revoke all on couriers from anon')
  await db.exec(`insert into auth.users values ('${DONO1}', 'um@exemplo.com'), ('${DONO2}', 'dono@exemplo.com');
    insert into store_members (store_id, user_id, role) select id, '${DONO1}', 'owner' from stores where slug = 'tudoai';`)
  await db.exec(sql('novo_cliente.sql'))
  await db.exec("delete from settings where key in ('opens_at', 'closes_at')")
  loja = (await q("select id from stores where slug = 'tudoai'"))[0].id
  outra = (await q("select id from stores where slug = 'lanchonete-exemplo'"))[0].id
  const [z] = await q('select id, fee from delivery_zones where store_id = $1 and fee > 0 order by fee limit 1', [loja])
  zona = z.id
  taxa = Number(z.fee)
  await q('update items set stock = 500')
  item = (await q('select id from items where store_id = $1 and price >= 20 limit 1', [loja]))[0].id
})

beforeEach(async () => {
  await como(null)
  await db.exec('delete from bookings; delete from couriers')
  await q('update delivery_zones set fee = $2 where id = $1', [zona, taxa])
})

describe('taxa do motoboy', () => {
  it('soma a taxa do bairro, mesmo quando o cliente ganhou entrega grátis', async () => {
    const m = await novoMotoboy('Zé')
    const p = await novoPedido()
    await levar(p, m)
    const r = await ler(p)
    expect(Number(r.delivery_fee)).toBe(0)
    expect(Number(r.courier_fee)).toBe(taxa)
  })

  it('não muda quando a loja muda a taxa do bairro, nem aceita valor digitado', async () => {
    const m = await novoMotoboy('Zé')
    const p = await novoPedido()
    await levar(p, m)
    await q('update delivery_zones set fee = 99 where id = $1', [zona])
    await q('update bookings set courier_fee = 500 where id = $1', [p])
    expect(Number((await ler(p)).courier_fee)).toBe(taxa)
  })

  it('tirar o motoboy tira a taxa', async () => {
    const m = await novoMotoboy('Zé')
    const p = await novoPedido()
    await levar(p, m)
    await levar(p, null)
    expect(await ler(p)).toMatchObject({ courier_id: null, courier_fee: null })
  })

  it('retirada no local não aceita motoboy', async () => {
    const m = await novoMotoboy('Zé')
    const p = await novoPedido(null)
    await expect(levar(p, m)).rejects.toThrow(/motoboy_sem_entrega/)
  })

  it('recusa motoboy de outra loja ou desativado', async () => {
    await como(null)
    const alheio = await novoMotoboy('Alheio', outra)
    const parado = await novoMotoboy('Parado', loja, false)
    const p = await novoPedido()
    await expect(levar(p, alheio)).rejects.toThrow(/motoboy_invalido/)
    await expect(levar(p, parado)).rejects.toThrow(/motoboy_invalido/)
  })

  it('depois de pago não troca de motoboy', async () => {
    const [a, b] = [await novoMotoboy('Ana'), await novoMotoboy('Bia')]
    const p = await novoPedido()
    await levar(p, a)
    await q('update bookings set courier_paid_at = now() where id = $1', [p])
    await expect(levar(p, b)).rejects.toThrow(/motoboy_pago/)
    await expect(levar(p, null)).rejects.toThrow(/motoboy_pago/)
  })
})

describe('cadastro', () => {
  it('motoboy com entrega não é apagado', async () => {
    const m = await novoMotoboy('Zé')
    const p = await novoPedido()
    await levar(p, m)
    await expect(q('delete from couriers where id = $1', [m])).rejects.toThrow(/foreign key/)
  })

  it('só a própria loja enxerga', async () => {
    await novoMotoboy('Zé')
    await como(DONO2)
    expect(await q('select 1 from couriers')).toEqual([])
    await expect(novoMotoboy('Intruso')).rejects.toThrow(/row-level security/)
    await db.exec('reset role; set role anon')
    await expect(q('select 1 from couriers')).rejects.toThrow(/permission denied/)
  })
})
