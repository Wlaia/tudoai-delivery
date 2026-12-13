import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Printer } from 'lucide-react'
import { useStore } from '@/features/store/StoreContext'
import { brl, dateBR, formatPagamento, onlyDigits, toWaNumber, waLink } from '@/lib/format'
import { agruparItensPorSetor, imprimirCupom58mm, rawbtHref } from '@/lib/printer'
import type { PrintMode } from '@/types'
import { adminFriendly, getBooking, patchBooking } from './adminApi'
import { useConfig } from './useConfig'
import { AcoesPedido } from './AcoesPedido'
import { MotoboyDoPedido } from './MotoboyDoPedido'
import { Carregando, Falha, Selo } from './ui'
import { useAsync } from './useAsync'

export function PedidoAdmin() {
  const { id = '' } = useParams()
  const { href } = useStore()
  const r = useAsync(() => getBooking(id), [id])
  const [nota, setNota] = useState<string | null>(null)
  const [msg, setMsg] = useState('')
  const { settings } = useConfig()

  if (r.status === 'loading') return <Carregando />
  if (r.status === 'error') return <Falha onRetry={r.recarregar} />
  const b = r.data
  const texto = nota ?? b.internal_notes
  const salvar = async () => {
    try { await patchBooking(b.id, { internal_notes: texto }); setMsg('Salvo.') } catch (e) { setMsg(adminFriendly(e)) }
  }
  return (
    <>
      <Link to={href('/admin/pedidos')} className="inline-flex min-h-[44px] items-center font-bold text-laranja">← Pedidos</Link>
      <div className="flex items-start justify-between gap-2">
        <h1 className="text-2xl font-extrabold">{b.customers.name}</h1><Selo s={b.status} />
      </div>
      <p className="mt-1 font-bold text-laranja">{dateBR(b.event_date)} às {b.event_time.slice(0, 5)}</p>

      <section className="mt-4 rounded-2xl border border-linha bg-card p-4">
        <h2 className="text-lg font-extrabold">Cliente e entrega</h2>
        <p className="mt-1">
          <a className="inline-flex min-h-[44px] items-center font-bold underline" href={`tel:+${toWaNumber(b.customers.whatsapp)}`}>{onlyDigits(b.customers.whatsapp)}</a>
          {' · '}<a className="inline-flex min-h-[44px] items-center font-bold underline" href={waLink(b.customers.whatsapp, `Olá, ${b.customers.name.split(' ')[0]}!`)}>WhatsApp</a>
        </p>
        <p>{b.address}</p>
        {b.notes && <p className="mt-2 italic">“{b.notes}”</p>}
      </section>

      <section className="mt-4 rounded-2xl border border-linha bg-card p-4">
        <h2 className="text-lg font-extrabold">Itens e valores</h2>
        <ul className="mt-2 space-y-1">{b.booking_items.map((i, n) => <li key={n} className="flex justify-between"><span>{i.qty}× {i.name}{i.details && <span className="block text-sm text-suave">{i.details}</span>}</span><span>{brl(i.unit_price * i.qty)}</span></li>)}</ul>
        {!!b.discount && <p className="mt-2 flex justify-between font-bold"><span>Cupom {b.coupon_code}</span><span>− {brl(b.discount)}</span></p>}
        <p className="mt-2 flex justify-between"><span>Taxa de entrega</span><span>{b.delivery_fee > 0 ? brl(b.delivery_fee) : 'Grátis'}</span></p>
        <p className="flex justify-between"><span>Pagamento</span><span className="font-bold">{formatPagamento(b.payment_method, b.change_for)}</span></p>
        <p className="flex justify-between text-lg font-extrabold"><span>Total</span><span>{brl(b.total)}</span></p>
        {b.decline_reason && <p className="mt-2"><b>Motivo da recusa:</b> {b.decline_reason}</p>}
      </section>

      {settings.motoboy_ativo === 'on' && <MotoboyDoPedido b={b} onChanged={r.recarregar} />}

      <div className="mt-4"><AcoesPedido b={b} onChanged={r.recarregar} /></div>

      <section className="mt-6 space-y-2 rounded-2xl border border-linha bg-card p-4">
        <h2 className="text-lg font-extrabold">Impressão térmica (58mm)</h2>
        {(() => {
          const mode = (settings.print_mode as PrintMode) || 'unico'
          const grupos = agruparItensPorSetor(b)
          const empresa = settings.company_name || 'TudoAi Delivery'
          const temSetores = grupos.length > 0 && mode !== 'unico'
          return (
            <>
              <button type="button" className="btn w-full gap-2" onClick={() => imprimirCupom58mm(b, empresa, { mode })}>
                <Printer size={18} /> {temSetores ? 'Imprimir tudo (Caixa + Setores)' : 'Imprimir cupom (58mm)'}
              </button>
              <a className="btn-contorno w-full gap-2" href={rawbtHref(b, empresa, { mode })}>
                <Printer size={18} /> Imprimir direto no Android (RawBT)
              </a>
              {grupos.length > 0 && (
                <div className="pt-2">
                  <p className="mb-1.5 text-xs font-bold text-suave">Imprimir comanda por setor:</p>
                  <div className="flex flex-wrap gap-1.5">
                    {grupos.map((g) => (
                      <button
                        key={g.sector}
                        type="button"
                        onClick={() => imprimirCupom58mm(b, empresa, { sector: g.sector })}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-linha bg-creme px-3 text-xs font-bold"
                      >
                        <Printer size={13} /> {g.sector} ({g.items.length})
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )
        })()}
      </section>

      <section className="mt-6 rounded-2xl border border-linha bg-card p-4">
        <label htmlFor="nota" className="block text-lg font-extrabold">Observações internas</label>
        <textarea id="nota" className="campo" rows={3} value={texto} onChange={(e) => { setNota(e.target.value); setMsg('') }} />
        <button className="btn btn-claro mt-2" onClick={salvar}>Salvar observação</button>
        <span role="status" className="ml-3 font-bold">{msg}</span>
      </section>

      <section className="mt-6 rounded-2xl border border-linha bg-card p-4">
        <h2 className="text-lg font-extrabold">Histórico</h2>
        <ol className="mt-2 space-y-1 text-sm">
          {(b.booking_events ?? []).slice().sort((a, c) => a.created_at.localeCompare(c.created_at)).map((e, n) => (
            <li key={n}>{new Date(e.created_at).toLocaleString('pt-BR')} — <b>{e.to_status.replace('_', ' ')}</b>{e.note ? ` (${e.note})` : ''}</li>
          ))}
        </ol>
      </section>
    </>
  )
}
