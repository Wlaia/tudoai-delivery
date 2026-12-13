// Loja fechada não recebe pedido (horário de Brasília).
import type { PGlite } from '@electric-sql/pglite'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { instalarBanco, sql } from './instalar'

let db: PGlite
let loja: string
let item: string

const q = async <T = any>(s: string, p: unknown[] = []) => (await db.query<T>(s, p)).rows
const horario = async (abre: string | null, fecha: string | null) => {
  await db.exec("reset role; delete from settings where key in ('opens_at', 'closes_at')")
  for (const [k, v] of [['opens_at', abre], ['closes_at', fecha]])
    if (v !== null) await q('insert into settings (store_id, key, value, is_public) values ($1, $2, $3, true)', [loja, k, v])
}
const aberta = async (hora: string) => (await q('select loja_aberta($1, $2::timestamp) r', [loja, '2026-12-13 ' + hora]))[0].r
/** Hora de agora em Brasília, deslocada em horas. */
const daqui = async (h: number) => (await q("select to_char(now() at time zone 'America/Sao_Paulo' + make_interval(hours => $1), 'HH24:MI') r", [h]))[0].r
const pedir = async () => {
  await db.exec('set role anon')
  try {
    await q(`select create_booking('Maria Souza', '24999034081', null, null, 'Rua A, 10', null, null, '', $1::jsonb, '', $2)`,
      [JSON.stringify([{ item_id: item, qty: 1 }]), loja])
    return 'aceito'
  } catch (e) { return (e as Error).message } finally { await db.exec('reset role') }
}
const total = async () => (await q('select (select count(*) from bookings)::int p, (select count(*) from customers)::int c'))[0]

beforeAll(async () => {
  db = await instalarBanco({ comHorario: true })
  await db.exec('grant all on all tables in schema public to anon, authenticated')
  loja = (await q("select id from stores where slug = 'tudoai'"))[0].id
  await q('update items set stock = 50')
  item = (await q('select id from items where price >= 20 limit 1'))[0].id
})
beforeEach(async () => { await db.exec('reset role; delete from bookings; delete from customers') })

describe('horário de funcionamento', () => {
  it('a instalação deixa 10h às 23h, visível ao público, na loja padrão e nas novas', async () => {
    await db.exec(sql('novo_cliente.sql'))
    const linhas = await q("select s.slug, g.key, g.value, g.is_public from settings g join stores s on s.id = g.store_id where g.key in ('opens_at', 'closes_at') order by 1, 2")
    expect(linhas.map((l) => [l.slug, l.key, l.value, l.is_public])).toEqual([
      ['lanchonete-exemplo', 'closes_at', '23:00', true], ['lanchonete-exemplo', 'opens_at', '10:00', true],
      ['tudoai', 'closes_at', '23:00', true], ['tudoai', 'opens_at', '10:00', true],
    ])
  })

  it.each([['02:41', false], ['09:59', false], ['10:00', true], ['22:59', true], ['23:00', false]])('10h às 23h: às %s aberta = %s', async (hora, esperado) => {
    await horario('10:00', '23:00')
    expect(await aberta(hora)).toBe(esperado)
  })

  it.each([['17:59', false], ['18:00', true], ['23:30', true], ['01:59', true], ['02:00', false]])('passando da meia-noite, 18h às 2h: às %s aberta = %s', async (hora, esperado) => {
    await horario('18:00', '02:00')
    expect(await aberta(hora)).toBe(esperado)
  })

  it.each([[null, null], ['', ''], ['dez', '23:00'], ['00:00', '00:00']])('sem horário válido ou abrindo e fechando na mesma hora, fica aberta: %s / %s', async (a, f) => {
    await horario(a, f)
    expect(await aberta('03:00')).toBe(true)
  })

  it('fechada: o pedido é recusado e nada fica gravado', async () => {
    await horario(await daqui(2), await daqui(3))
    expect(await pedir()).toBe('loja_fechada')
    expect(await total()).toEqual({ p: 0, c: 0 })
  })

  it('aberta: o pedido entra', async () => {
    await horario(await daqui(-1), await daqui(1))
    expect(await pedir()).toBe('aceito')
  })
})
