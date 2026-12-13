import type { BookingStatus } from '@/types'

export interface PedidoMotoboy {
  status: BookingStatus
  courier_id?: string | null
  courier_fee?: number | null
  courier_paid_at?: string | null
}
export interface Resumo<M, P> {
  motoboy: M
  /** Entregas ainda não pagas */
  abertas: P[]
  aPagar: number
  pagoNoMes: number
  /** Todas as entregas que contam, pagas ou não */
  entregas: number
}

const CONTA = new Set<BookingStatus>(['confirmado', 'realizado'])
const somar = (ps: PedidoMotoboy[]) => Math.round(ps.reduce((s, p) => s + Math.round((p.courier_fee ?? 0) * 100), 0)) / 100

/** Só pedido de entrega (tem bairro) pede motoboy, e só com a opção ligada. */
export const pedeMotoboy = (ativo: boolean, b: { zone_id?: string | null; courier_id?: string | null }) =>
  ativo && !!b.zone_id && !b.courier_id

/** mes no formato 'AAAA-MM' */
export function resumoMotoboys<M extends { id: string }, P extends PedidoMotoboy>(motoboys: M[], pedidos: P[], mes: string): Resumo<M, P>[] {
  return motoboys.map((motoboy) => {
    const dele = pedidos.filter((p) => p.courier_id === motoboy.id && CONTA.has(p.status))
    const abertas = dele.filter((p) => !p.courier_paid_at)
    const pagas = dele.filter((p) => p.courier_paid_at?.startsWith(mes))
    return { motoboy, abertas, aPagar: somar(abertas), pagoNoMes: somar(pagas), entregas: dele.length }
  })
}
