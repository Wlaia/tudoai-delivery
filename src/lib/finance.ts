import type { BookingStatus } from '@/types'

export interface FinBooking {
  event_date: string; status: BookingStatus; total: number; deposit_amount: number; deposit_paid: boolean; balance_paid?: boolean
  items: { name: string; qty: number }[]
}
const VALE = new Set<BookingStatus>(['confirmado', 'realizado'])

export function computeFinance(bs: FinBooking[], month: string /* 'YYYY-MM' */) {
  const ativos = bs.filter((b) => VALE.has(b.status))
  const sinalRecebido = bs.filter((b) => b.deposit_paid && b.status !== 'cancelado' && b.status !== 'recusado')
    .reduce((s, b) => s + b.deposit_amount, 0)
  // a receber: o que falta nos eventos confirmados ainda não realizados
  const aReceber = bs.filter((b) => b.status === 'confirmado' && !b.balance_paid).reduce((s, b) => s + b.total - (b.deposit_paid ? b.deposit_amount : 0), 0)
  const totalMes = ativos.filter((b) => b.event_date.startsWith(month)).reduce((s, b) => s + b.total, 0)
  const porItem = new Map<string, number>()
  const porMes = new Map<string, number>()
  for (const b of ativos) {
    for (const i of b.items) porItem.set(i.name, (porItem.get(i.name) ?? 0) + i.qty)
    const m = b.event_date.slice(5, 7); porMes.set(m, (porMes.get(m) ?? 0) + 1)
  }
  const topo = <T,>(m: Map<string, T>) => [...m.entries()].sort((a, b) => Number(b[1]) - Number(a[1]) || a[0].localeCompare(b[0]))
  return { sinalRecebido, aReceber, totalMes, maisAlugados: topo(porItem).slice(0, 5), mesesFortes: topo(porMes).slice(0, 3) }
}
