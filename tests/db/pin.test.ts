// Limite de tentativas do PIN do cliente, nos dois lugares onde ele é conferido.
import type { PGlite } from '@electric-sql/pglite'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { instalarBanco } from './instalar'

const FONE = '24988887777'
const PIN = '482913'
let db: PGlite
let loja: string
let item: string

const q = async <T = any>(s: string, p: unknown[] = []) => (await db.query<T>(s, p)).rows
const entrar = async (pin: string, fone = FONE) =>
  (await q('select login_customer($1, $2, $3) j', [loja, fone, pin]))[0].j
const errar = async (vezes: number) => { for (let i = 0; i < vezes; i++) await entrar('0000') }
/** Faz o bloqueio vencer, como se o tempo tivesse passado. */
const esperar = async () => { await db.exec("reset role; update customers set pin_locked_until = now() - interval '1 second' where pin_locked_until is not null; set role anon") }
const minutosBloqueado = async () => {
  await db.exec('reset role')
  const [r] = await q('select round(extract(epoch from pin_locked_until - now()) / 60)::int m from customers where pin_hash is not null and whatsapp = $1', [FONE])
  await db.exec('set role anon')
  return r.m
}
const pedir = async (pin: string, extra: { itens?: unknown; salvar?: boolean; fone?: string } = {}) => {
  const [{ t }] = await q(`select create_booking('Outro Nome', $1, null, null, 'Rua A, 10', null, null, '', $2::jsonb, '', $3, 'dinheiro', null, $4, $5) t`,
    [extra.fone ?? FONE, JSON.stringify(extra.itens ?? [{ item_id: item, qty: 1 }]), loja, pin, extra.salvar ?? false])
  return (await q('select get_booking_by_token($1) j', [t]))[0].j.customer_name as string
}

beforeAll(async () => {
  db = await instalarBanco()
  await db.exec('grant all on all tables in schema public to anon, authenticated')
  loja = (await q("select id from stores where slug = 'tudoai'"))[0].id
  await q('update items set stock = 50')
  item = (await q('select id from items where price >= 20 limit 1'))[0].id
})

beforeEach(async () => {
  await db.exec('reset role; delete from bookings; delete from customers; set role anon')
  await q(`select register_customer($1, 'Joao Silva', $2, $3)`, [loja, FONE, PIN])
})

describe('login', () => {
  it('PIN certo entra; PIN errado devolve o erro sem desfazer a contagem', async () => {
    expect((await entrar(PIN)).customer.name).toBe('Joao Silva')
    expect(await entrar('0000')).toEqual({ error: 'credenciais_invalidas' })
  })

  it('na quinta tentativa errada bloqueia, e aí nem o PIN certo entra', async () => {
    await errar(4)
    expect(await entrar('0000')).toEqual({ error: 'pin_bloqueado' })
    expect(await entrar(PIN)).toEqual({ error: 'pin_bloqueado' })
    expect(await minutosBloqueado()).toBe(15)
  })

  it('o bloqueio cresce a cada novas 5 erradas: 15 min, 1 hora, 24 horas', async () => {
    await errar(5); await esperar()
    await errar(5)
    expect(await minutosBloqueado()).toBe(60)
    await esperar(); await errar(5)
    expect(await minutosBloqueado()).toBe(24 * 60)
    await esperar(); await errar(5)
    expect(await minutosBloqueado()).toBe(24 * 60)
  })

  it('tentar durante o bloqueio não o estende', async () => {
    await errar(5); await errar(20)
    expect(await minutosBloqueado()).toBe(15)
  })

  it('depois do bloqueio o PIN certo entra e zera a contagem', async () => {
    await errar(5); await esperar()
    expect((await entrar(PIN)).customer.name).toBe('Joao Silva')
    await errar(4)
    expect((await entrar(PIN)).customer.name).toBe('Joao Silva')
  })

  it('telefone sem cadastro responde como PIN errado', async () => {
    expect(await entrar(PIN, '24911112222')).toEqual({ error: 'credenciais_invalidas' })
  })

  it('o público não chama a conferência de PIN direto', async () => {
    await expect(q('select * from verificar_pin($1, $2, $3)', [loja, FONE, PIN])).rejects.toThrow(/permission denied/)
  })
})

describe('pedido com PIN', () => {
  it('PIN certo liga o pedido ao cadastro, sem deixar cliente repetido', async () => {
    expect(await pedir(PIN)).toBe('Joao Silva')
    await db.exec('reset role')
    expect((await q('select count(*)::int n from customers'))[0].n).toBe(1)
  })

  it('PIN errado no pedido conta para o mesmo limite', async () => {
    for (let i = 0; i < 5; i++) expect(await pedir('0000')).toBe('Outro Nome')
    expect(await entrar(PIN)).toEqual({ error: 'pin_bloqueado' })
    expect(await pedir(PIN)).toBe('Outro Nome')
  })

  it('pedido recusado não serve para descobrir o PIN', async () => {
    const semItem = [{ item_id: '00000000-0000-0000-0000-000000000000', qty: 1 }]
    const falha = (pin: string) => pedir(pin, { itens: semItem }).then(() => 'passou', (e: Error) => e.message)
    expect(await falha(PIN)).toBe(await falha('0000'))
    await q(`select 1`)
    const comBairroRuim = (pin: string) => q(
      `select create_booking('X Y', $1, null, null, 'Rua A', $2, null, '', $3::jsonb, '', $4, 'dinheiro', null, $5, false, 'Rua Nova')`,
      [FONE, '00000000-0000-0000-0000-000000000000', JSON.stringify([{ item_id: item, qty: 1 }]), loja, pin],
    ).then(() => 'passou', (e: Error) => e.message)
    expect(await comBairroRuim(PIN)).toBe(await comBairroRuim('0000'))
  })

  it('criar PIN junto com o pedido continua funcionando', async () => {
    const fone = '24933334444'
    await pedir('773182', { salvar: true, fone })
    expect((await entrar('773182', fone)).orders).toHaveLength(1)
  })
})
