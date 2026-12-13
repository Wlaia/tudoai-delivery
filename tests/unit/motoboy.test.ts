import { describe, expect, it } from 'vitest'
import { pedeMotoboy, resumoMotoboys } from '@/lib/motoboy'

const pedido = (id: string, extra: object = {}) => ({
  id, status: 'realizado' as const, zone_id: 'z', courier_id: 'a', courier_fee: 7, courier_paid_at: null as string | null,
  event_date: '2026-12-13', ...extra,
})

describe('quando pedir o motoboy', () => {
  it('só com a opção ligada, em pedido de entrega e sem motoboy ainda', () => {
    expect(pedeMotoboy(true, { zone_id: 'z', courier_id: null })).toBe(true)
    expect(pedeMotoboy(false, { zone_id: 'z', courier_id: null })).toBe(false)
    expect(pedeMotoboy(true, { zone_id: null, courier_id: null })).toBe(false)
    expect(pedeMotoboy(true, { zone_id: 'z', courier_id: 'a' })).toBe(false)
  })
})

describe('conta de cada motoboy', () => {
  const motoboys = [{ id: 'a' }, { id: 'b' }]

  it('separa o que está a pagar do que já foi pago no mês', () => {
    const [a, b] = resumoMotoboys(motoboys, [
      pedido('1'),
      pedido('2', { status: 'confirmado', courier_fee: 4.99 }),
      pedido('3', { courier_paid_at: '2026-12-10T12:00:00Z', courier_fee: 10 }),
      pedido('4', { courier_paid_at: '2026-11-10T12:00:00Z' }),
      pedido('5', { status: 'cancelado' }),
    ], '2026-12')
    expect(a.abertas.map((p) => p.id)).toEqual(['1', '2'])
    expect(a.aPagar).toBe(11.99)
    expect(a.pagoNoMes).toBe(10)
    expect(a.entregas).toBe(4) // todas as que contam, pagas ou não
    expect(b).toMatchObject({ aPagar: 0, entregas: 0 })
  })
})
