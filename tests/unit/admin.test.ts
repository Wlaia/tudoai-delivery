import { describe, expect, it } from 'vitest'
import { fillTemplate, varsDoPedido } from '../../src/lib/messages'
import { monthMatrix } from '../../src/lib/calendar'
import { computeFinance, type FinBooking } from '../../src/lib/finance'

describe('mensagens', () => {
  it('preenche variáveis e some com as desconhecidas', () => {
    expect(fillTemplate('Oi, {nome}! {x} Dia {data}', { nome: 'Ana', data: '10/01/2027' })).toBe('Oi, Ana! Dia 10/01/2027')
  })
  it('usa só o primeiro nome e formata data e valores', () => {
    const v = varsDoPedido({ customer: 'Maria Souza', date: '2027-01-15', total: 150, deposit: 45 })
    expect(v.nome).toBe('Maria'); expect(v.data).toBe('15/01/2027')
    expect(v.sinal.replace(/\s/g, ' ')).toBe('R$ 45,00')
  })
})
describe('calendário', () => {
  it('janeiro de 2027 começa numa sexta e tem 31 dias', () => {
    const m = monthMatrix(2027, 0)
    expect(m[0].indexOf('2027-01-01')).toBe(5)
    expect(m.flat().filter(Boolean)).toHaveLength(31)
    expect(m.every((r) => r.length === 7)).toBe(true)
  })
})
describe('financeiro', () => {
  const b = (o: Partial<FinBooking>): FinBooking => ({ event_date: '2027-01-10', status: 'confirmado', total: 1000, deposit_amount: 300, deposit_paid: true, items: [{ name: 'Plataforma', qty: 1 }], ...o })
  it('calcula sinal, a receber e total do mês ignorando recusados/cancelados', () => {
    const r = computeFinance([b({}), b({ status: 'cancelado' }), b({ status: 'realizado', deposit_paid: true, event_date: '2027-02-02' }), b({ status: 'pendente', deposit_paid: false })], '2027-01')
    expect(r.sinalRecebido).toBe(600)
    expect(r.aReceber).toBe(700)
    expect(r.totalMes).toBe(1000)
    expect(r.maisAlugados[0]).toEqual(['Plataforma', 2])
    expect(r.mesesFortes.map((m) => m[0])).toEqual(['01', '02'])
  })
})
