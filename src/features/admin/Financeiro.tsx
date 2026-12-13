import { useMemo, useState } from 'react'
import { Bike, Calendar, Clock, CreditCard, Download, MapPin, Package, Store, TrendingUp, Users } from 'lucide-react'
import { computeFinanceReport, PAYMENT_LABELS, periodRange, STATUS_LABELS, type PeriodPreset } from '@/lib/finance'
import { brl, dateBR, onlyDigits, todayISO } from '@/lib/format'
import { listBookings, listCouriers, listZones } from './adminApi'
import { Carregando, Falha, Titulo } from './ui'
import { useAsync } from './useAsync'

const PERIODOS: [PeriodPreset, string][] = [
  ['hoje', 'Hoje'],
  ['ontem', 'Ontem'],
  ['7d', '7 dias'],
  ['mes', 'Este mês'],
  ['mes_passado', 'Mês passado'],
  ['tudo', 'Tudo'],
  ['custom', 'Personalizado'],
]

const carregarDadosFinanceiro = async () => {
  const [bookings, zones, couriers] = await Promise.all([
    listBookings(),
    listZones(),
    listCouriers().catch(() => []),
  ])
  return { bookings, zones, couriers }
}

export function Financeiro() {
  const r = useAsync(carregarDadosFinanceiro)
  const hoje = todayISO()
  const [preset, setPreset] = useState<PeriodPreset>('mes')
  const [customFrom, setCustomFrom] = useState(`${hoje.slice(0, 7)}-01`)
  const [customTo, setCustomTo] = useState(hoje)
  const [ordenarProd, setOrdenarProd] = useState<'receita' | 'qty'>('receita')

  const { from, to } = useMemo(
    () => periodRange(preset, hoje, customFrom, customTo),
    [preset, hoje, customFrom, customTo],
  )

  const rep = useMemo(() => {
    if (r.status !== 'ok') return null
    return computeFinanceReport(r.data.bookings, r.data.zones, r.data.couriers, from, to)
  }, [r, from, to])

  if (r.status === 'loading') return <><Titulo>Financeiro</Titulo><Carregando /></>
  if (r.status === 'error' || !rep) return <Falha onRetry={r.recarregar} />

  const produtosOrdenados = [...rep.porProduto].sort((a, b) =>
    ordenarProd === 'receita' ? b.receita - a.receita || b.qty - a.qty : b.qty - a.qty || b.receita - a.receita,
  )
  const maxDiaTotal = Math.max(1, ...rep.porDia.map((d) => d.total))
  const maxHoraTotal = Math.max(1, ...rep.porFaixaHora.map((h) => h.total))

  const exportarCsv = () => {
    const linhas = [
      ['Data', 'Hora', 'Cliente', 'WhatsApp', 'Status', 'Tipo', 'Pagamento', 'Pago', 'Itens (R$)', 'Entrega (R$)', 'Desconto (R$)', 'Total (R$)'].join(';'),
      ...rep.filtrados.map((b) => [
        b.event_date,
        (b.event_time || '').slice(0, 5),
        `"${b.customers.name.replace(/"/g, '""')}"`,
        onlyDigits(b.customers.whatsapp),
        STATUS_LABELS[b.status] ?? b.status,
        !b.zone_id && /retirada|balc[aã]o/i.test(b.address) ? 'Balcão' : 'Delivery',
        PAYMENT_LABELS[b.payment_method ?? 'pix_maquininha'] ?? '',
        b.balance_paid || b.deposit_paid ? 'Sim' : 'Não',
        b.items_total.toFixed(2).replace('.', ','),
        b.delivery_fee.toFixed(2).replace('.', ','),
        (b.discount ?? 0).toFixed(2).replace('.', ','),
        b.total.toFixed(2).replace('.', ','),
      ].join(';')),
    ]
    const blob = new Blob(['\uFEFF' + linhas.join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `financeiro-${from}-a-${to}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const card = 'rounded-2xl border border-linha bg-card p-4'

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Titulo>Financeiro e Relatórios</Titulo>
        <button type="button" onClick={exportarCsv} disabled={rep.filtrados.length === 0} className="btn-contorno min-h-[38px] gap-1.5 px-3 text-xs">
          <Download size={15} /> Exportar CSV
        </button>
      </div>

      {/* Filtro de período */}
      <section className={card}>
        <div className="flex flex-wrap gap-1.5">
          {PERIODOS.map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setPreset(k)}
              className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                preset === k ? 'bg-tinta text-creme' : 'border border-linha bg-creme text-tinta'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {preset === 'custom' && (
          <div className="mt-3 grid grid-cols-2 gap-3 border-t border-linha pt-3">
            <div>
              <label htmlFor="fin-de" className="block text-xs font-bold text-suave">De</label>
              <input id="fin-de" type="date" className="campo mt-1" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} />
            </div>
            <div>
              <label htmlFor="fin-ate" className="block text-xs font-bold text-suave">Até</label>
              <input id="fin-ate" type="date" className="campo mt-1" value={customTo} onChange={(e) => setCustomTo(e.target.value)} />
            </div>
          </div>
        )}
        <p className="mt-2.5 text-xs text-suave">
          Período: {preset === 'tudo' ? 'Todo o histórico' : `${dateBR(from)} até ${dateBR(to)}`} ·{' '}
          <b>{rep.validosCount}</b> {rep.validosCount === 1 ? 'pedido válido' : 'pedidos válidos'}
          {rep.canceladosCount > 0 && ` (${rep.canceladosCount} cancelado/recusado)`}
        </p>
      </section>

      {/* KPIs Principais */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className={card}>
          <p className="text-xs font-bold text-suave">Faturamento bruto</p>
          <p className="mt-1 text-2xl font-extrabold text-laranja">{brl(rep.faturamento)}</p>
          <p className="mt-1 text-xs text-suave">Ticket médio: <b>{brl(rep.ticketMedio)}</b></p>
        </div>
        <div className={card}>
          <p className="text-xs font-bold text-suave">Recebido (baixado)</p>
          <p className="mt-1 text-2xl font-extrabold text-verde">{brl(rep.recebido)}</p>
          <p className="mt-1 text-xs text-suave">A receber: <b>{brl(rep.aReceber)}</b></p>
        </div>
        <div className={card}>
          <p className="text-xs font-bold text-suave">Produtos vs Entrega</p>
          <p className="mt-1 text-xl font-extrabold">{brl(rep.itensTotal)}</p>
          <p className="mt-1 text-xs text-suave">
            Taxas: <b>{brl(rep.taxasEntrega)}</b>
            {rep.descontos > 0 && ` · Desc.: −${brl(rep.descontos)}`}
          </p>
        </div>
        <div className={card}>
          <p className="text-xs font-bold text-suave">Canais de venda</p>
          <div className="mt-1.5 space-y-1 text-xs">
            <p className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1"><Bike size={13} className="text-laranja" /> Delivery ({rep.deliveryCount})</span>
              <b>{brl(rep.deliveryTotal)}</b>
            </p>
            <p className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1"><Store size={13} className="text-verde" /> Balcão ({rep.balcaoCount})</span>
              <b>{brl(rep.balcaoTotal)}</b>
            </p>
          </div>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Formas de Pagamento */}
        <section className={card}>
          <h2 className="mb-3 flex items-center gap-2 text-base font-extrabold">
            <CreditCard size={18} className="text-laranja" /> Formas de pagamento
          </h2>
          {rep.porPagamento.length === 0 ? (
            <p className="text-sm text-suave">Nenhum pedido válido no período.</p>
          ) : (
            <ul className="space-y-3">
              {rep.porPagamento.map((p) => (
                <li key={p.method} className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-bold">
                      {p.label} <span className="text-xs font-normal text-suave">({p.count}× · {p.pct.toFixed(0)}%)</span>
                    </span>
                    <span className="font-extrabold">{brl(p.total)}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-creme">
                    <div className="h-full rounded-full bg-laranja" style={{ width: `${Math.max(4, p.pct)}%` }} />
                  </div>
                  <p className="text-[11px] text-suave">
                    Recebido: {brl(p.recebido)} · Em aberto: {brl(Math.max(0, p.total - p.recebido))}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Status dos Pedidos */}
        <section className={card}>
          <h2 className="mb-3 flex items-center gap-2 text-base font-extrabold">
            <TrendingUp size={18} className="text-laranja" /> Pedidos por status
          </h2>
          {rep.porStatus.length === 0 ? (
            <p className="text-sm text-suave">Sem pedidos no período.</p>
          ) : (
            <ul className="divide-y divide-linha text-sm">
              {rep.porStatus.map((s) => (
                <li key={s.status} className="flex items-center justify-between py-2">
                  <span>
                    <b>{s.label}</b> <span className="text-xs text-suave">({s.count} {s.count === 1 ? 'pedido' : 'pedidos'})</span>
                  </span>
                  <span className="font-extrabold">{brl(s.total)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Ranking de Produtos */}
        <section className={`${card} lg:col-span-2`}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-extrabold">
              <Package size={18} className="text-laranja" /> Produtos e combos mais vendidos
            </h2>
            <div className="flex gap-1 rounded-full border border-linha bg-creme p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setOrdenarProd('receita')}
                className={`rounded-full px-2.5 py-1 font-bold ${ordenarProd === 'receita' ? 'bg-tinta text-creme' : 'text-tinta'}`}
              >
                Por receita
              </button>
              <button
                type="button"
                onClick={() => setOrdenarProd('qty')}
                className={`rounded-full px-2.5 py-1 font-bold ${ordenarProd === 'qty' ? 'bg-tinta text-creme' : 'text-tinta'}`}
              >
                Por quantidade
              </button>
            </div>
          </div>
          {produtosOrdenados.length === 0 ? (
            <p className="text-sm text-suave">Nenhum item vendido no período.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-linha text-xs text-suave">
                    <th className="pb-2 pr-2">#</th>
                    <th className="pb-2 pr-2">Produto / Combo</th>
                    <th className="pb-2 pr-2 text-right">Qtd</th>
                    <th className="pb-2 pr-2 text-right">Receita</th>
                    <th className="pb-2 text-right">Part.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-linha">
                  {produtosOrdenados.slice(0, 20).map((p, idx) => (
                    <tr key={p.name}>
                      <td className="py-2 pr-2 text-xs font-bold text-suave">{idx + 1}º</td>
                      <td className="py-2 pr-2 font-bold">{p.name}</td>
                      <td className="py-2 pr-2 text-right font-bold">{p.qty}×</td>
                      <td className="py-2 pr-2 text-right font-extrabold">{brl(p.receita)}</td>
                      <td className="py-2 text-right text-xs text-suave">{p.pct.toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Faturamento por Dia */}
        <section className={card}>
          <h2 className="mb-3 flex items-center gap-2 text-base font-extrabold">
            <Calendar size={18} className="text-laranja" /> Faturamento por dia
          </h2>
          {rep.porDia.length === 0 ? (
            <p className="text-sm text-suave">Sem vendas no período.</p>
          ) : (
            <ul className="max-h-72 space-y-2 overflow-y-auto pr-1 text-xs">
              {rep.porDia.map((d) => (
                <li key={d.day} className="space-y-1">
                  <div className="flex justify-between">
                    <span className="font-bold">{dateBR(d.day)} · <span className="font-normal text-suave">{d.count} ped.</span></span>
                    <span className="font-extrabold">{brl(d.total)}</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-creme">
                    <div className="h-full rounded-full bg-verde" style={{ width: `${Math.max(4, (d.total / maxDiaTotal) * 100)}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Horários de Pico */}
        <section className={card}>
          <h2 className="mb-3 flex items-center gap-2 text-base font-extrabold">
            <Clock size={18} className="text-laranja" /> Horários de pico
          </h2>
          <ul className="space-y-2.5 text-xs">
            {rep.porFaixaHora.map((h) => (
              <li key={h.label} className="space-y-1">
                <div className="flex justify-between">
                  <span className="font-bold">{h.label} · <span className="font-normal text-suave">{h.count} ped.</span></span>
                  <span className="font-extrabold">{brl(h.total)}</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-creme">
                  <div className="h-full rounded-full bg-amarelo" style={{ width: `${h.total > 0 ? Math.max(4, (h.total / maxHoraTotal) * 100) : 0}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* Bairros / Delivery */}
        <section className={card}>
          <h2 className="mb-3 flex items-center gap-2 text-base font-extrabold">
            <MapPin size={18} className="text-laranja" /> Entregas por bairro
          </h2>
          {rep.porBairro.length === 0 ? (
            <p className="text-sm text-suave">Nenhuma entrega no período.</p>
          ) : (
            <ul className="divide-y divide-linha text-sm">
              {rep.porBairro.map((z) => (
                <li key={z.name} className="flex items-center justify-between py-2">
                  <div>
                    <p className="font-bold">{z.name}</p>
                    <p className="text-xs text-suave">{z.count} {z.count === 1 ? 'entrega' : 'entregas'} · Taxas: {brl(z.taxas)}</p>
                  </div>
                  <span className="font-extrabold">{brl(z.total)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Top Clientes */}
        <section className={card}>
          <h2 className="mb-3 flex items-center gap-2 text-base font-extrabold">
            <Users size={18} className="text-laranja" /> Melhores clientes do período
          </h2>
          {rep.topClientes.length === 0 ? (
            <p className="text-sm text-suave">Sem clientes no período.</p>
          ) : (
            <ul className="divide-y divide-linha text-sm">
              {rep.topClientes.map((c) => (
                <li key={`${c.name}-${c.whatsapp}`} className="flex items-center justify-between py-2">
                  <div>
                    <p className="font-bold">{c.name}</p>
                    <p className="text-xs text-suave">{onlyDigits(c.whatsapp) || 'Sem WhatsApp'} · {c.count} {c.count === 1 ? 'pedido' : 'pedidos'}</p>
                  </div>
                  <span className="font-extrabold">{brl(c.total)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Motoboys (se houver corridas) */}
        {rep.porMotoboy.length > 0 && (
          <section className={`${card} lg:col-span-2`}>
            <h2 className="mb-3 flex items-center gap-2 text-base font-extrabold">
              <Bike size={18} className="text-laranja" /> Repasse de motoboys
            </h2>
            <ul className="divide-y divide-linha text-sm">
              {rep.porMotoboy.map((m) => (
                <li key={m.name} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div>
                    <p className="font-bold">{m.name}</p>
                    <p className="text-xs text-suave">{m.count} {m.count === 1 ? 'entrega' : 'entregas'} · Pago: {brl(m.paidFee)} · Em aberto: {brl(m.pendingFee)}</p>
                  </div>
                  <span className="font-extrabold">{brl(m.totalFee)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  )
}
