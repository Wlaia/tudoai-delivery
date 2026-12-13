import { useState } from 'react'
import { useStore } from '@/features/store/StoreContext'
import { waLink } from '@/lib/format'
import { fillTemplate, varsDoPedido } from '@/lib/messages'
import { pedeMotoboy } from '@/lib/motoboy'
import { imprimirCupom58mm } from '@/lib/printer'
import { adminFriendly, patchBooking, type AdminBooking } from './adminApi'
import { EscolhaMotoboy } from './EscolhaMotoboy'
import { useConfig } from './useConfig'

/** Botões de ação conforme o status. Para WhatsApp usa <a> (celulares bloqueiam janela aberta após await). */
export function AcoesPedido({ b, onChanged, compacto = false }: { b: AdminBooking; onChanged: () => void; compacto?: boolean }) {
  const { href } = useStore()
  const { settings, templates, carregado } = useConfig()
  const [escolhendo, setEscolhendo] = useState(false)
  const [recusando, setRecusando] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [novaData, setNovaData] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')

  const pago = Boolean(b.balance_paid || b.deposit_paid)
  const baixarPagamento = () => confirmar('Confirmar recebimento do pagamento deste pedido?', () => {
    const agora = new Date().toISOString()
    void mudar({ deposit_paid: true, deposit_paid_at: agora, balance_paid: true, balance_paid_at: agora })
  })
  const mensagem = (modelo: string, reason?: string) => waLink(b.customers.whatsapp, fillTemplate(templates[modelo] ?? '', varsDoPedido({
    customer: b.customers.name, date: b.event_date, total: b.total, deposit: b.deposit_amount,
    pix: settings.pix_key || null, link: `${location.origin}${href(`/pedido/${b.token}`)}`, reason,
  })))

  const mudar = async (patch: Record<string, unknown>) => {
    setOcupado(true); setErro('')
    try { await patchBooking(b.id, patch); onChanged(); return true } catch (e) { setErro(adminFriendly(e)); return false } finally { setOcupado(false) }
  }
  const aceitar = async () => {
    if (await mudar({ status: 'aguardando_sinal' })) {
      imprimirCupom58mm(b, settings.company_name || 'TudoAi Delivery')
    }
  }
  const confirmar = (msg: string, fn: () => void) => { if (window.confirm(msg)) fn() }
  const sair = () => {
    if (pedeMotoboy(settings.motoboy_ativo === 'on', b)) setEscolhendo(true)
    else void mudar({ status: 'confirmado' })
  }
  const levar = async (id: string | null) => {
    if (await mudar({ status: 'confirmado', ...(id ? { courier_id: id } : {}) })) setEscolhendo(false)
  }

  // compacto (lista e cards): botões pequenos lado a lado; o resto fica no detalhe do pedido.
  const peq = 'inline-flex min-h-[40px] flex-1 items-center justify-center rounded-full px-3 text-center text-sm font-bold leading-tight'
  const bt = compacto ? `${peq} bg-laranja text-white disabled:opacity-60` : 'btn w-full disabled:opacity-60'
  const sec = compacto ? `${peq} border border-linha bg-card text-tinta` : 'btn btn-claro w-full'
  const zap = (rotulo: string, modelo: string, reason?: string, curto = rotulo) => <a className={sec} href={mensagem(modelo, reason)}>{compacto ? curto : rotulo}</a>

  return (
    <div className={compacto && !recusando ? 'flex flex-wrap gap-1.5' : 'space-y-2'}>
      {erro && <p role="alert" className="font-bold" style={{ color: '#B3261E' }}>{erro}</p>}
      {b.status === 'pendente' && !recusando && (
        <>
          <button className={bt} disabled={ocupado} onClick={aceitar}>Aceitar e imprimir</button>
          <button className={sec} onClick={() => setRecusando(true)}>Recusar…</button>
        </>
      )}
      {b.status === 'pendente' && recusando && (
        <div className="space-y-2 rounded-2xl border border-linha bg-card p-4">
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
      {b.status === 'aguardando_sinal' && escolhendo && <EscolhaMotoboy ocupado={ocupado} onEscolher={levar} onVoltar={() => setEscolhendo(false)} />}
      {b.status === 'aguardando_sinal' && !escolhendo && (
        // sem as configurações carregadas não se sabe se a loja usa motoboy
        <button className={bt} disabled={ocupado || !carregado} onClick={sair}>
          {compacto ? 'Saiu p/ entrega' : 'Saiu para entrega'}
        </button>
      )}
      {b.status === 'confirmado' && (
        <>
          {!compacto && zap('Avisar cliente no WhatsApp', 'confirmacao')}
          <button className={bt} disabled={ocupado} onClick={() => mudar({ status: 'realizado' })}>{compacto ? 'Entregue' : 'Marcar como entregue'}</button>
        </>
      )}
      {b.status === 'realizado' && !compacto && zap('Enviar agradecimento no WhatsApp', 'agradecimento', undefined, 'Agradecer')}
      {b.status !== 'recusado' && b.status !== 'cancelado' && !pago && (
        <button className={sec} disabled={ocupado} onClick={baixarPagamento}>
          {compacto ? 'Baixar pgto' : 'Dar baixa no pagamento'}
        </button>
      )}
      {b.status !== 'recusado' && b.status !== 'cancelado' && pago && !compacto && (
        <p className="rounded-xl bg-verde/15 px-3 py-2 text-center text-sm font-bold text-verde">Pagamento baixado ✔</p>
      )}
      {b.status === 'recusado' && zap('Avisar cliente no WhatsApp', 'recusa', b.decline_reason ?? undefined, 'Avisar')}
      {!compacto && (b.status === 'aguardando_sinal' || b.status === 'confirmado') && (
        <button className="min-h-[44px] w-full font-bold underline" disabled={ocupado}
          onClick={() => confirmar('Cancelar este pedido?', () => mudar({ status: 'cancelado' }))}>Cancelar pedido</button>
      )}
    </div>
  )
}
