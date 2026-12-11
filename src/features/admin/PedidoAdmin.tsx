import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useStore } from '@/features/store/StoreContext'
import { comEscolhas, brl, dateBR, formatPagamento, onlyDigits, toWaNumber, waLink } from '@/lib/format'
import { montarChecklist } from '@/lib/checklist'
import { mensagemEquipe } from '@/lib/messages'
import { gerarIcs } from '@/lib/ics'
import { imprimirCupom58mm, rawbtHref } from '@/lib/printer'
import { adminFriendly, conteudoPacotes, getBooking, patchBooking } from './adminApi'
import { useConfig } from './useConfig'
import { AcoesPedido } from './AcoesPedido'
import { Carregando, Falha, Selo } from './ui'
import { useAsync } from './useAsync'

export function PedidoAdmin() {
  const { id = '' } = useParams()
  const { href } = useStore()
  const r = useAsync(() => getBooking(id), [id])
  const [nota, setNota] = useState<string | null>(null)
  const [msg, setMsg] = useState('')
  const { settings } = useConfig()
  const lista = useAsync(async () => {
    if (r.status !== 'ok') return []
    const b = r.data
    return montarChecklist(b.booking_items, await conteudoPacotes(b.booking_items.map((i) => i.package_id).filter((x): x is string => !!x)))
  }, [r.status === 'ok' ? r.data.id : ''])

  if (r.status === 'loading') return <Carregando />
  if (r.status === 'error') return <Falha onRetry={r.recarregar} />
  const b = r.data
  const texto = nota ?? b.internal_notes
  const baixar = (blob: Blob, nome: string) => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  const contrato = async () => {
    const { gerarContratoPdf } = await import('@/features/contract/contract')
    baixar(await gerarContratoPdf({
      empresa: settings.company_name || 'TudoAi Delivery', enderecoEmpresa: settings.address || '', whatsappEmpresa: settings.whatsapp || '',
      cliente: b.customers.name, whatsappCliente: b.customers.whatsapp, data: b.event_date, hora: b.event_time, local: b.address, convidados: b.guests,
      itens: b.booking_items, taxa: b.delivery_fee, total: b.total, sinal: b.deposit_amount, sinalPago: b.deposit_paid,
      regras: settings.cancel_rules || '', numero: b.token.slice(0, 8).toUpperCase(),
    }), `contrato-${b.customers.name.split(' ')[0].toLowerCase()}-${b.event_date}.pdf`)
  }
  const ics = () => baixar(new Blob([gerarIcs({
    uid: b.id, titulo: `Festa - ${b.customers.name}`, data: b.event_date, hora: b.event_time, local: b.address,
    descricao: `Itens: ${b.booking_items.map((i) => `${i.qty}x ${comEscolhas(i)}`).join(', ')}`,
  })], { type: 'text/calendar' }), `evento-${b.event_date}.ics`)
  const itensLista = lista.status === 'ok' ? lista.data : []
  const textoEquipe = mensagemEquipe({ data: b.event_date, hora: b.event_time, local: b.address, itens: itensLista })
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

      <section className="mt-4 rounded-festa bg-card p-4">
        <h2 className="text-lg font-extrabold">Cliente e local</h2>
        <p className="mt-1">
          <a className="inline-flex min-h-[44px] items-center font-bold underline" href={`tel:+${toWaNumber(b.customers.whatsapp)}`}>{onlyDigits(b.customers.whatsapp)}</a>
          {' · '}<a className="inline-flex min-h-[44px] items-center font-bold underline" href={waLink(b.customers.whatsapp, `Olá, ${b.customers.name.split(' ')[0]}!`)}>WhatsApp</a>
        </p>
        <p>{b.address}</p>
        {b.guests && <p>{b.guests} convidados</p>}
        {b.notes && <p className="mt-2 italic">“{b.notes}”</p>}
      </section>

      <section className="mt-4 rounded-festa bg-card p-4">
        <h2 className="text-lg font-extrabold">Itens e valores</h2>
        <ul className="mt-2 space-y-1">{b.booking_items.map((i, n) => <li key={n} className="flex justify-between"><span>{i.qty}× {i.name}{i.details && <span className="block text-sm text-suave">{i.details}</span>}</span><span>{brl(i.unit_price * i.qty)}</span></li>)}</ul>
        <p className="mt-2 flex justify-between"><span>Taxa de entrega</span><span>{b.delivery_fee > 0 ? brl(b.delivery_fee) : 'Grátis'}</span></p>
        <p className="flex justify-between"><span>Pagamento</span><span className="font-bold">{formatPagamento(b.payment_method, b.change_for)}</span></p>
        <p className="flex justify-between text-lg font-extrabold"><span>Total</span><span>{brl(b.total)}</span></p>
        <p className="flex justify-between"><span>{b.deposit_amount >= b.total ? 'Valor total' : 'Sinal'} {b.deposit_paid ? '(recebido)' : '(a receber)'}</span><span>{brl(b.deposit_amount)}</span></p>
        {(b.status === 'confirmado' || b.status === 'realizado') && b.total > b.deposit_amount && <p className="flex justify-between"><span>Saldo {b.balance_paid ? '(recebido)' : '(a receber)'}</span><span>{brl(b.total - b.deposit_amount)}</span></p>}
        {b.decline_reason && <p className="mt-2"><b>Motivo da recusa:</b> {b.decline_reason}</p>}
      </section>

      <div className="mt-4"><AcoesPedido b={b} onChanged={r.recarregar} /></div>

      <section className="mt-6 space-y-2 rounded-2xl border border-linha bg-card p-4">
        <h2 className="text-lg font-extrabold">Impressão e documentos</h2>
        <button type="button" className="btn w-full" onClick={() => imprimirCupom58mm(b, settings.company_name || 'TudoAi Delivery')}>
          Imprimir cupom (58mm)
        </button>
        <a className="btn-contorno w-full" href={rawbtHref(b, settings.company_name || 'TudoAi Delivery')}>
          Imprimir direto no Android (RawBT)
        </a>
        <button className="btn btn-claro w-full" onClick={contrato}>Gerar contrato (PDF)</button>
        {b.status === 'confirmado' && <button className="btn btn-claro w-full" onClick={ics}>Adicionar ao calendário (.ics)</button>}
      </section>

      <section className="mt-6 rounded-festa bg-card p-4">
        <h2 className="text-lg font-extrabold">Lista de montagem</h2>
        <p className="text-sm">{dateBR(b.event_date)} às {b.event_time.slice(0, 5)} · {b.address}</p>
        {lista.status === 'loading' && <p role="status">Carregando…</p>}
        {lista.status === 'error' && <p role="alert">Não foi possível montar a lista.</p>}
        <ul className="mt-2 space-y-1">
          {itensLista.map((i) => <li key={i.name}><label className="flex min-h-[44px] items-center gap-3"><input type="checkbox" className="h-6 w-6" /> {i.qty}× {i.name}</label></li>)}
        </ul>
        <a className="btn btn-claro mt-2 w-full" href={`https://wa.me/?text=${encodeURIComponent(textoEquipe)}`}>Enviar para a equipe (WhatsApp)</a>
      </section>

      <section className="mt-6 rounded-festa bg-card p-4">
        <label htmlFor="nota" className="block text-lg font-extrabold">Observações internas</label>
        <textarea id="nota" className="campo" rows={3} value={texto} onChange={(e) => { setNota(e.target.value); setMsg('') }} />
        <button className="btn btn-claro mt-2" onClick={salvar}>Salvar observação</button>
        <span role="status" className="ml-3 font-bold">{msg}</span>
      </section>

      <section className="mt-6 rounded-festa bg-card p-4">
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
