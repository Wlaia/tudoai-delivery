import type { AdminBooking, Courier, ZonaAdmin } from '@/features/admin/adminApi'
import type { BookingStatus, PaymentMethod } from '@/types'

export interface FinBooking {
  event_date: string; status: BookingStatus; total: number; deposit_amount: number; deposit_paid: boolean; balance_paid?: boolean
  items: { name: string; qty: number }[]
}
const VALE = new Set<BookingStatus>(['confirmado', 'realizado'])

export function computeFinance(bs: FinBooking[], month: string /* 'YYYY-MM' */) {
  const ativos = bs.filter((b) => VALE.has(b.status))
  const sinalRecebido = bs.filter((b) => b.deposit_paid && b.status !== 'cancelado' && b.status !== 'recusado')
    .reduce((s, b) => s + b.deposit_amount, 0)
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

export type PeriodPreset = 'hoje' | 'ontem' | '7d' | 'mes' | 'mes_passado' | 'tudo' | 'custom'

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  pix_maquininha: 'Pix na maquininha',
  credito: 'Crédito',
  debito: 'Débito',
  dinheiro: 'Dinheiro',
  pix_online: 'Pix online',
}

export const STATUS_LABELS: Record<BookingStatus, string> = {
  pendente: 'Recebido',
  aguardando_sinal: 'Em produção',
  confirmado: 'Saiu p/ entrega',
  realizado: 'Entregue',
  recusado: 'Recusado',
  cancelado: 'Cancelado',
}

const FAIXAS_HORA: { label: string; min: number; max: number }[] = [
  { label: 'Manhã (06h–11h)', min: 6, max: 11 },
  { label: 'Almoço (11h–15h)', min: 11, max: 15 },
  { label: 'Tarde (15h–18h)', min: 15, max: 18 },
  { label: 'Noite (18h–23h)', min: 18, max: 23 },
  { label: 'Madrugada (23h–06h)', min: 23, max: 30 },
]

export function periodRange(preset: PeriodPreset, today: string, customFrom: string, customTo: string): { from: string; to: string } {
  const base = new Date(`${today}T12:00:00`)
  const iso = (d: Date) => d.toISOString().slice(0, 10)
  if (preset === 'hoje') return { from: today, to: today }
  if (preset === 'ontem') {
    const d = new Date(base); d.setDate(d.getDate() - 1)
    return { from: iso(d), to: iso(d) }
  }
  if (preset === '7d') {
    const d = new Date(base); d.setDate(d.getDate() - 6)
    return { from: iso(d), to: today }
  }
  if (preset === 'mes') return { from: `${today.slice(0, 7)}-01`, to: today }
  if (preset === 'mes_passado') {
    const d = new Date(base.getFullYear(), base.getMonth() - 1, 1, 12)
    const end = new Date(base.getFullYear(), base.getMonth(), 0, 12)
    return { from: iso(d), to: iso(end) }
  }
  if (preset === 'custom') return { from: customFrom || '2000-01-01', to: customTo || '2099-12-31' }
  return { from: '2000-01-01', to: '2099-12-31' }
}

export interface FinanceReport {
  totalPedidos: number
  validosCount: number
  canceladosCount: number
  canceladosTotal: number
  faturamento: number
  itensTotal: number
  taxasEntrega: number
  descontos: number
  recebido: number
  aReceber: number
  ticketMedio: number
  deliveryCount: number
  deliveryTotal: number
  balcaoCount: number
  balcaoTotal: number
  porPagamento: { method: PaymentMethod; label: string; count: number; total: number; recebido: number; pct: number }[]
  porStatus: { status: BookingStatus; label: string; count: number; total: number }[]
  porProduto: { name: string; qty: number; receita: number; pct: number }[]
  porDia: { day: string; count: number; total: number }[]
  porFaixaHora: { label: string; count: number; total: number }[]
  porBairro: { name: string; count: number; total: number; taxas: number }[]
  porMotoboy: { name: string; count: number; totalFee: number; paidFee: number; pendingFee: number }[]
  topClientes: { name: string; whatsapp: string; count: number; total: number }[]
  filtrados: AdminBooking[]
}

const isRetirada = (b: AdminBooking) =>
  !b.zone_id && /retirada|balc[aã]o/i.test(b.address)

export function computeFinanceReport(
  bookings: AdminBooking[],
  zones: ZonaAdmin[],
  couriers: Courier[],
  from: string,
  to: string,
): FinanceReport {
  const filtrados = bookings.filter((b) => b.event_date >= from && b.event_date <= to)
  const validos = filtrados.filter((b) => b.status !== 'cancelado' && b.status !== 'recusado')
  const cancelados = filtrados.filter((b) => b.status === 'cancelado' || b.status === 'recusado')

  const faturamento = validos.reduce((s, b) => s + b.total, 0)
  const itensTotal = validos.reduce((s, b) => s + b.items_total, 0)
  const taxasEntrega = validos.reduce((s, b) => s + b.delivery_fee, 0)
  const descontos = validos.reduce((s, b) => s + (b.discount ?? 0), 0)
  const recebido = validos.reduce((s, b) => (b.balance_paid || b.deposit_paid ? s + b.total : s), 0)
  const aReceber = Math.max(0, faturamento - recebido)
  const ticketMedio = validos.length > 0 ? faturamento / validos.length : 0

  let deliveryCount = 0; let deliveryTotal = 0
  let balcaoCount = 0; let balcaoTotal = 0

  const payMap = new Map<PaymentMethod, { count: number; total: number; recebido: number }>()
  const statusMap = new Map<BookingStatus, { count: number; total: number }>()
  const prodMap = new Map<string, { qty: number; receita: number }>()
  const dayMap = new Map<string, { count: number; total: number }>()
  const hourMap = new Map<string, { count: number; total: number }>(FAIXAS_HORA.map((f) => [f.label, { count: 0, total: 0 }]))
  const zoneMap = new Map<string, { name: string; count: number; total: number; taxas: number }>()
  const courierMap = new Map<string, { name: string; count: number; totalFee: number; paidFee: number; pendingFee: number }>()
  const custMap = new Map<string, { name: string; whatsapp: string; count: number; total: number }>()

  const zoneById = new Map(zones.map((z) => [z.id, `${z.name} (${z.city})`]))
  const courierById = new Map(couriers.map((c) => [c.id, c.name]))

  for (const b of filtrados) {
    const st = statusMap.get(b.status) ?? { count: 0, total: 0 }
    st.count += 1; st.total += b.total
    statusMap.set(b.status, st)
  }

  for (const b of validos) {
    if (isRetirada(b)) {
      balcaoCount += 1; balcaoTotal += b.total
    } else {
      deliveryCount += 1; deliveryTotal += b.total
    }

    const pm: PaymentMethod = b.payment_method ?? 'pix_maquininha'
    const pAcc = payMap.get(pm) ?? { count: 0, total: 0, recebido: 0 }
    pAcc.count += 1; pAcc.total += b.total
    if (b.balance_paid || b.deposit_paid) pAcc.recebido += b.total
    payMap.set(pm, pAcc)

    for (const item of b.booking_items) {
      const cleanName = item.name.replace(' (exemplo)', '')
      const pr = prodMap.get(cleanName) ?? { qty: 0, receita: 0 }
      pr.qty += item.qty
      pr.receita += item.unit_price * item.qty
      prodMap.set(cleanName, pr)
    }

    const dAcc = dayMap.get(b.event_date) ?? { count: 0, total: 0 }
    dAcc.count += 1; dAcc.total += b.total
    dayMap.set(b.event_date, dAcc)

    const hRaw = Number((b.event_time || '12:00').slice(0, 2))
    const hNorm = hRaw < 6 ? hRaw + 24 : hRaw
    const faixa = FAIXAS_HORA.find((f) => hNorm >= f.min && hNorm < f.max) ?? FAIXAS_HORA[3]
    const hAcc = hourMap.get(faixa.label)!
    hAcc.count += 1; hAcc.total += b.total

    if (!isRetirada(b)) {
      const zKey = b.zone_id ?? '__outro__'
      const zName = b.zone_id ? (zoneById.get(b.zone_id) ?? 'Bairro removido') : 'Sem bairro vinculado'
      const zAcc = zoneMap.get(zKey) ?? { name: zName, count: 0, total: 0, taxas: 0 }
      zAcc.count += 1; zAcc.total += b.total; zAcc.taxas += b.delivery_fee
      zoneMap.set(zKey, zAcc)
    }

    if (b.courier_id) {
      const cName = courierById.get(b.courier_id) ?? 'Motoboy'
      const cAcc = courierMap.get(b.courier_id) ?? { name: cName, count: 0, totalFee: 0, paidFee: 0, pendingFee: 0 }
      const fee = b.courier_fee ?? 0
      cAcc.count += 1; cAcc.totalFee += fee
      if (b.courier_paid_at) cAcc.paidFee += fee
      else cAcc.pendingFee += fee
      courierMap.set(b.courier_id, cAcc)
    }

    const cKey = b.customers.whatsapp || b.customers.name
    const cu = custMap.get(cKey) ?? { name: b.customers.name, whatsapp: b.customers.whatsapp, count: 0, total: 0 }
    cu.count += 1; cu.total += b.total
    custMap.set(cKey, cu)
  }

  const porPagamento = [...payMap.entries()]
    .map(([method, v]) => ({
      method,
      label: PAYMENT_LABELS[method] ?? method,
      count: v.count,
      total: v.total,
      recebido: v.recebido,
      pct: faturamento > 0 ? (v.total / faturamento) * 100 : 0,
    }))
    .sort((a, b) => b.total - a.total)

  const ORDEM_STATUS: BookingStatus[] = ['pendente', 'aguardando_sinal', 'confirmado', 'realizado', 'recusado', 'cancelado']
  const porStatus = ORDEM_STATUS
    .map((status) => {
      const v = statusMap.get(status) ?? { count: 0, total: 0 }
      return { status, label: STATUS_LABELS[status], count: v.count, total: v.total }
    })
    .filter((s) => s.count > 0)

  const totalProdutosReceita = [...prodMap.values()].reduce((s, p) => s + p.receita, 0)
  const porProduto = [...prodMap.entries()]
    .map(([name, v]) => ({
      name,
      qty: v.qty,
      receita: v.receita,
      pct: totalProdutosReceita > 0 ? (v.receita / totalProdutosReceita) * 100 : 0,
    }))
    .sort((a, b) => b.receita - a.receita || b.qty - a.qty)

  const porDia = [...dayMap.entries()]
    .map(([day, v]) => ({ day, count: v.count, total: v.total }))
    .sort((a, b) => b.day.localeCompare(a.day))

  const porFaixaHora = FAIXAS_HORA.map((f) => ({ label: f.label, ...hourMap.get(f.label)! }))
  const porBairro = [...zoneMap.values()].sort((a, b) => b.total - a.total)
  const porMotoboy = [...courierMap.values()].sort((a, b) => b.count - a.count)
  const topClientes = [...custMap.values()].sort((a, b) => b.total - a.total || b.count - a.count).slice(0, 10)

  return {
    totalPedidos: filtrados.length,
    validosCount: validos.length,
    canceladosCount: cancelados.length,
    canceladosTotal: cancelados.reduce((s, b) => s + b.total, 0),
    faturamento,
    itensTotal,
    taxasEntrega,
    descontos,
    recebido,
    aReceber,
    ticketMedio,
    deliveryCount,
    deliveryTotal,
    balcaoCount,
    balcaoTotal,
    porPagamento,
    porStatus,
    porProduto,
    porDia,
    porFaixaHora,
    porBairro,
    porMotoboy,
    topClientes,
    filtrados,
  }
}
