import { useState } from 'react'
import { waLink } from '@/lib/format'
import { fillTemplate, varsDoPedido } from '@/lib/messages'
import { adminFriendly, patchBooking, type AdminBooking } from './adminApi'
import { useConfig } from './useConfig'

/** Botões de ação conforme o status. Para WhatsApp usa <a> (celulares bloqueiam janela aberta após await). */
export function AcoesPedido({ b, onChanged, compacto = false }: { b: AdminBooking; onChanged: () => void; compacto?: boolean }) {
  const { settings, templates } = useConfig()
  const [recusando, setRecusando] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [novaData, setNovaData] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')

  const integral = b.total > 0 && b.deposit_amount >= b.total
  const mensagem = (modelo: string, reason?: string) => waLink(b.customers.whatsapp, fillTemplate(templates[modelo] ?? '', varsDoPedido({
    customer: b.customers.name, date: b.event_date, total: b.total, deposit: b.deposit_amount,
    pix: settings.pix_key || null, link: `${location.origin}/pedido/${b.token}`, reason,
  })))

  const mudar = async (patch: Record<string, unknown>) => {
    setOcupado(true); setErro('')
    try { await patchBooking(b.id, patch); onChanged() } catch (e) { setErro(adminFriendly(e)) } finally { setOcupado(false) }
  }
  const confirmar = (msg: string, fn: () => void) => { if (window.confirm(msg)) fn() }

  // compacto (lista e cards): botões pequenos lado a lado; o resto fica no detalhe do pedido.
  const peq = 'inline-flex min-h-[40px] flex-1 items-center justify-center rounded-full px-3 text-center text-sm font-bold leading-tight'
  const bt = compacto ? `${peq} bg-laranja text-white disabled:opacity-60` : 'btn w-full disabled:opacity-60'
  const sec = compacto ? `${peq} border-2 border-tinta/20 bg-white` : 'btn btn-claro w-full'
  const zap = (rotulo: string, modelo: string, reason?: string, curto = rotulo) => <a className={sec} href={mensagem(modelo, reason)}>{compacto ? curto : rotulo}</a>

  return (
    <div className={compacto && !recusando ? 'flex flex-wrap gap-1.5' : 'space-y-2'}>
      {erro && <p role="alert" className="font-bold" style={{ color: '#B3261E' }}>{erro}</p>}
      {b.status === 'pendente' && !recusando && (
        <>
          <button className={bt} disabled={ocupado} onClick={() => mudar({ status: 'aguardando_sinal' })}>Aceitar</button>
          <button className={sec} onClick={() => setRecusando(true)}>Recusar…</button>
        </>
      )}
      {b.status === 'pendente' && recusando && (
        <div className="space-y-2 rounded-festa bg-white p-4">
          <label htmlFor={`motivo-${b.id}`} className="block font-bold">Motivo (opcional)</label>
          <textarea id={`motivo-${b.id}`} className="campo" rows={2} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
          <label htmlFor={`data-${b.id}`} className="block font-bold">Sugerir outra data (opcional)</label>
          <input id={`data-${b.id}`} type="date" className="campo" value={novaData} onChange={(e) => setNovaData(e.target.value)} />
          <button className={bt} disabled={ocupado}
            onClick={() => mudar({ status: 'recusado', decline_reason: [motivo.trim(), novaData && `Sugestão: ${novaData.split('-').reverse().join('/')}`].filter(Boolean).join(' · ') || null })}>
            Confirmar recusa
          </button>
          <button className={sec} onClick={() => setRecusando(false)}>Voltar</button>
        </div>
      )}
      {b.status === 'aguardando_sinal' && (
        <>
          {integral ? zap('Enviar pedido de pagamento no WhatsApp', 'pedido_total', undefined, 'Pedir pagamento')
            : zap('Enviar pedido de sinal no WhatsApp', 'pedido_sinal', undefined, 'Pedir sinal')}
          <button className={bt} disabled={ocupado}
            onClick={() => confirmar(integral ? 'Marcar o valor total como recebido e confirmar a reserva?' : 'Marcar o sinal como recebido e confirmar a reserva?', () => {
              const agora = new Date().toISOString()
              void mudar({ status: 'confirmado', deposit_paid: true, deposit_paid_at: agora, ...(integral ? { balance_paid: true, balance_paid_at: agora } : {}) })
            })}>
            {integral ? (compacto ? 'Pago' : 'Marcar pagamento recebido') : compacto ? 'Sinal recebido' : 'Marcar sinal recebido'}
          </button>
        </>
      )}
      {b.status === 'confirmado' && (
        <>
          {!compacto && zap('Enviar confirmação no WhatsApp', 'confirmacao')}
          {zap('Enviar lembrete no WhatsApp', 'lembrete', undefined, 'Lembrete')}
          <button className={bt} disabled={ocupado} onClick={() => mudar({ status: 'realizado' })}>{compacto ? 'Realizado' : 'Marcar como realizado'}</button>
        </>
      )}
      {b.status === 'realizado' && zap('Enviar agradecimento no WhatsApp', 'agradecimento', undefined, 'Agradecer')}
      {(b.status === 'confirmado' || b.status === 'realizado') && !b.balance_paid && b.total > b.deposit_amount && (
        <>
          {zap('Cobrar saldo no WhatsApp', 'saldo', undefined, 'Cobrar saldo')}
          <button className={sec} disabled={ocupado}
            onClick={() => confirmar('Marcar o saldo como recebido?', () => mudar({ balance_paid: true, balance_paid_at: new Date().toISOString() }))}>
            {compacto ? 'Saldo recebido' : 'Marcar saldo recebido'}
          </button>
        </>
      )}
      {b.status === 'recusado' && zap('Avisar a cliente no WhatsApp', 'recusa', b.decline_reason ?? undefined, 'Avisar')}
      {!compacto && (b.status === 'aguardando_sinal' || b.status === 'confirmado') && (
        <button className="min-h-[44px] w-full font-bold underline" disabled={ocupado}
          onClick={() => confirmar('Cancelar este pedido? A data será liberada.', () => mudar({ status: 'cancelado' }))}>Cancelar pedido</button>
      )}
    </div>
  )
}
