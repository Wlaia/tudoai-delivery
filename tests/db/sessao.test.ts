// Regra do PIN novo (6 números, sem os óbvios) e chave de sessão no lugar do PIN guardado.
import type { PGlite } from '@electric-sql/pglite'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { instalarBanco } from './instalar'

const FONE = '24988887777'
const PIN = '482913'
let db: PGlite
let loja: string
let item: string

const q = async <T = any>(s: string, p: unknown[] = []) => (await db.query<T>(s, p)).rows
const um = async (s: string, p: unknown[] = []) => (await q(`select ${s} r`, p))[0].r
const cadastrar = (pin: string, fone = FONE) => um("register_customer($1, 'Joao Silva', $2, $3)", [loja, fone, pin])
const entrar = (pin: string, fone = FONE) => um('login_customer($1, $2, $3)', [loja, fone, pin])
const historico = (sessao: string, l = loja) => um('customer_history($1, $2)', [l, sessao])
const pedir = async (o: { sessao?: string; pin?: string; salvar?: boolean; fone?: string; rua?: string } = {}) => {
  const t = await um(`create_booking('Outro Nome', $1, null, null, 'Rua A, 10', null, null, '', $2::jsonb, '', $3, 'dinheiro', null, $4, $5, $6, '', '', $7)`,
    [o.fone ?? FONE, JSON.stringify([{ item_id: item, qty: 1 }]), loja, o.pin ?? '', o.salvar ?? false, o.rua ?? '', o.sessao ?? ''])
  return (await um('get_booking_by_token($1)', [t])).customer_name as string
}
const comoDono = async (s: string, p: unknown[] = []) => {
  await db.exec('reset role')
  const r = await q(s, p)
  await db.exec('set role anon')
  return r
}

beforeAll(async () => {
  db = await instalarBanco()
  await db.exec('grant all on all tables in schema public to anon, authenticated; revoke all on customer_sessions from anon, authenticated')
  loja = (await q("select id from stores where slug = 'tudoai'"))[0].id
  await q('update items set stock = 50')
  item = (await q('select id from items where price >= 20 limit 1'))[0].id
})

beforeEach(async () => {
  await db.exec('reset role; delete from bookings; delete from customers; set role anon')
})

describe('PIN novo', () => {
  it.each(['4821', '48291', '1234567', 'abcdef'])('recusa o que não tem 6 números: %s', async (pin) => {
    await expect(cadastrar(pin)).rejects.toThrow(/pin_invalido/)
  })

  it.each(['000000', '777777', '123456', '654321', '012345', '121212', '123123', '887777'])('recusa PIN fácil de adivinhar: %s', async (pin) => {
    await expect(cadastrar(pin)).rejects.toThrow(/pin_fraco/)
  })

  it('criar PIN fácil junto com o pedido não cria cadastro, mas o pedido sai', async () => {
    expect(await pedir({ pin: '123456', salvar: true })).toBe('Outro Nome')
    expect(await comoDono('select 1 from customers where pin_hash is not null')).toEqual([])
  })

  it('quem já tinha PIN de 4 números continua entrando', async () => {
    await comoDono("insert into customers (store_id, name, whatsapp, pin_hash) values ($1, 'Antiga', $2, extensions.crypt('4821', extensions.gen_salt('bf')))", [loja, FONE])
    expect((await entrar('4821')).customer.name).toBe('Antiga')
  })
})

describe('chave de sessão', () => {
  it('cadastro e login devolvem uma chave, que mostra o histórico sem o PIN', async () => {
    const novo = await cadastrar(PIN)
    expect(novo.session).toMatch(/^[0-9a-f]{64}$/)
    const { session } = await entrar(PIN)
    expect(session).not.toBe(novo.session)
    expect((await historico(session)).customer.name).toBe('Joao Silva')
  })

  it('o banco guarda só o resumo da chave, e o público não lê a tabela', async () => {
    const { session } = await cadastrar(PIN)
    expect(await comoDono('select 1 from customer_sessions where token_hash = $1', [session])).toEqual([])
    await expect(q('select * from customer_sessions')).rejects.toThrow(/permission denied/)
    await expect(um('dados_cliente(gen_random_uuid())')).rejects.toThrow(/permission denied/)
  })

  it('chave inventada, vencida, de outra loja ou depois de sair não vale', async () => {
    const { session } = await cadastrar(PIN)
    const invalida = { error: 'sessao_invalida' }
    expect(await historico('f'.repeat(64))).toEqual(invalida)
    expect(await historico(session, '00000000-0000-0000-0000-000000000000')).toEqual(invalida)
    await comoDono("update customer_sessions set expires_at = now() - interval '1 second'")
    expect(await historico(session)).toEqual(invalida)
    const outra = (await entrar(PIN)).session
    await um('logout_customer($1)', [outra])
    expect(await historico(outra)).toEqual(invalida)
  })

  it('pedido com a chave entra no histórico da conta e atualiza o endereço', async () => {
    const { session } = await cadastrar(PIN)
    expect(await pedir({ sessao: session, rua: 'Rua Nova' })).toBe('Outro Nome') // salvar endereço novo também atualiza o nome, como antes
    const h = await historico(session)
    expect(h.orders).toHaveLength(1)
    expect(h.customer.address).toBe('Rua Nova')
    expect(await comoDono('select 1 from customers')).toHaveLength(1)
  })

  it('pedido com chave que não vale sai mesmo assim, sem cadastro', async () => {
    await cadastrar(PIN)
    expect(await pedir({ sessao: 'f'.repeat(64) })).toBe('Outro Nome')
  })
})
