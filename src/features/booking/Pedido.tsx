import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { Carregando, Vazio } from '@/components/Estados'
import { Confete } from '@/components/Confete'
import { PixPagamento } from './PixPagamento'
import { mensagemAcompanhar, numeroParaAcompanhar } from '../../../supabase/functions/_shared/whatsappMensagem'
import { loadBooking } from '@/lib/api'
import { esquecerPedido, guardarPedido } from '@/lib/meusPedidos'
import { comEscolhas, brl, dateBR, formatPagamento, waLink } from '@/lib/format'
import { useCatalogState } from '@/features/catalog/CatalogContext'
import { useStore } from '@/features/store/StoreContext'
import type { BookingStatus, BookingView } from '@/types'

const TEXTO: Record<BookingStatus, { t: string; d: string }> = {
  pendente: { t: 'Pedido enviado', d: 'Aguardando a loja aceitar seu pedido.' },
  aguardando_sinal: { t: 'Pedido aceito! Em produção', d: 'Estamos preparando seu pedido.' },
  confirmado: { t: 'Saiu para entrega', d: 'Seu pedido está a caminho! Prepare o pagamento na entrega.' },
  realizado: { t: 'Pedido entregue', d: 'Obrigado por pedir com a gente!' },
  recusado: { t: 'Não conseguimos atender esse pedido', d: 'Veja o motivo abaixo e fale com a gente para ajustar.' },
  cancelado: { t: 'Pedido cancelado', d: 'Se foi engano, chame no WhatsApp.' },
}
const ETAPAS: BookingStatus[] = ['pendente', 'aguardando_sinal', 'confirmado', 'realizado']

/** Verde com ✓ = já passou; laranja = onde o pedido está esperando; cinza = ainda vem. */
function BarraProgresso({ etapa, status, retirada }: { etapa: number; status: BookingStatus; retirada: boolean }) {
  const nomes = ['Recebido', 'Em produção', retirada ? 'Pronto p/ retirada' : 'Saiu p/ entrega', 'Entregue']
  const feitas = status === 'realizado' ? 4 : etapa
  return (
    <div className="relative mt-6" role="progressbar" aria-label="Etapas do pedido" aria-valuemin={1} aria-valuemax={4} aria-valuenow={etapa + 1}
      aria-valuetext={`Passo ${etapa + 1} de 4: ${nomes[etapa]}`}>
      <div className="absolute left-[12.5%] right-[12.5%] top-4 h-2 rounded-full bg-tinta/15">
        <div className="h-full rounded-full bg-[#2F7D4F]" style={{ width: `${(etapa / 3) * 100}%` }} />
      </div>
      <ol className="relative grid grid-cols-4 text-center text-xs">
        {nomes.map((nome, n) => {
          const feita = n < feitas
          const atual = !feita && n === etapa
          return (
            <li key={nome} className="flex flex-col items-center gap-1">
              <span aria-hidden className={`flex h-10 w-10 items-center justify-center rounded-full text-base font-extrabold ${feita ? 'bg-[#2F7D4F] text-white' : atual ? 'bg-laranja text-white ring-4 ring-laranja/30' : 'border border-linha bg-card text-suave'}`}>
                {feita ? '✓' : n + 1}
              </span>
              <span className={atual ? 'font-extrabold text-laranja' : feita ? 'font-bold' : 'text-suave'}>{nome}</span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

export function Pedido() {
  const { token = '' } = useParams()
  const { state } = useLocation()
  const cat = useCatalogState().state
  const { store, href } = useStore()
  const wa = cat.status === 'ok' ? cat.catalog.settings.whatsapp : '5524992777262'
  const [b, setB] = useState<BookingView | null | undefined>(undefined)
  const [copiado, setCopiado] = useState(false)

  useEffect(() => {
    let vivo = true
    const slug = store?.slug ?? 'tudoai'
    const buscar = () => loadBooking(token).then((v) => {
      if (!vivo) return
      setB(v)
      if (v && !['realizado', 'recusado', 'cancelado'].includes(v.status)) guardarPedido(token, v.event_date, undefined, Date.now(), slug)
      else esquecerPedido(token, undefined, slug)
    }, () => vivo && setB((x) => x ?? null))
    buscar()
    const id = setInterval(buscar, 10000) // acompanha mudanças de status
    return () => { vivo = false; clearInterval(id) }
  }, [token, store?.slug])

  if (b === undefined) return <Carregando />
  if (b === null) return <main className="mx-auto max-w-md px-5 py-16"><Vazio>Pedido não encontrado. Confira o link ou <Link className="font-bold underline" to={href('/')}>volte ao início</Link>.</Vazio></main>

  // festa para hoje/amanhã (ou sinal de 100%): o banco grava o sinal igual ao total
  const integral = b.total > 0 && b.deposit_amount >= b.total
  const naEntrega = b.payment_method !== 'pix_online'
  const pagamentoTexto = formatPagamento(b.payment_method, b.change_for)
  const retirada = b.address === 'Retirada no local'
  const etaTexto = retirada ? 'Retirada pronta em ~20–30 min' : `Entrega estimada em ${b.delivery_eta || '30–50 min'}`
  const tx = b.status === 'aguardando_sinal'
    ? (naEntrega
      ? { t: 'Pedido aceito! Em produção', d: `Estamos preparando seu pedido. Pagamento na ${retirada ? 'retirada' : 'entrega'}: ${pagamentoTexto}.` }
      : integral
        ? { t: 'Pedido aceito! Em produção', d: 'Estamos preparando seu pedido.' }
        : TEXTO[b.status])
    : b.status === 'confirmado' && retirada
      ? { t: 'Pronto para retirada', d: `Seu pedido está pronto para retirada. Pagamento no local: ${pagamentoTexto}.` }
      : b.status === 'confirmado'
        ? { t: 'Saiu para entrega', d: `Seu pedido está a caminho! Pagamento na entrega: ${pagamentoTexto}.` }
        : TEXTO[b.status]
  const numero = token.slice(0, 6).toUpperCase() // o mesmo do painel
  const msg = `Olá! Acabei de fazer o pedido nº ${numero} para ${dateBR(b.event_date)} às ${b.event_time.slice(0, 5)}.\n` +
    b.items.map((i) => `• ${i.qty}x ${comEscolhas(i)}`).join('\n') + `\nTotal estimado: ${brl(b.total)}`
  const msgComprovante = `Olá! Segue o comprovante do ${integral ? 'pagamento' : 'sinal'} do meu pedido nº ${numero} (${b.customer_name}).`
  const msgContato = `Olá! Sobre o meu pedido nº ${numero} (${b.customer_name}).`
  // o cliente começa a conversa (no número conectado) e só então recebe os avisos
  const numeroAviso = cat.status === 'ok' ? numeroParaAcompanhar(cat.catalog.settings) : ''
  const acompanhar = Boolean(numeroAviso) && ['pendente', 'aguardando_sinal', 'confirmado'].includes(b.status) && (naEntrega || b.status !== 'aguardando_sinal')
  const etapa = ETAPAS.indexOf(b.status)

  return (
    <main className="mx-auto max-w-2xl px-5 py-8">
      {(state as { novo?: boolean } | null)?.novo && b.status === 'pendente' && <Confete />}
      <p className="font-bold text-laranja">Olá, {b.customer_name.split(' ')[0]}!</p>
      <h1 className="text-3xl font-extrabold" aria-live="polite">{tx.t}</h1>
      <p className="mt-2">{tx.d}</p>

      {etapa >= 0 && <BarraProgresso etapa={etapa} status={b.status} retirada={retirada} />}

      {b.status !== 'recusado' && b.status !== 'cancelado' && b.status !== 'realizado' && (
        <section className="mt-5 flex items-center justify-between gap-3 rounded-2xl border border-linha bg-card p-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-suave">Tempo de espera</p>
            <p className="font-titulo text-lg font-extrabold text-tinta">{etaTexto}</p>
          </div>
          <span className="selo-destaque shrink-0">{retirada ? 'Retirada' : 'Delivery'}</span>
        </section>
      )}

      {b.status === 'recusado' && b.decline_reason && <p className="mt-4 rounded-2xl border border-linha bg-card p-4"><b>Motivo:</b> {b.decline_reason}</p>}

      {b.status === 'aguardando_sinal' && !naEntrega && (
        <section className="mt-6 rounded-festa bg-amarelo/40 p-5">
          <h2 className="text-xl font-extrabold">Pagar o {integral ? 'valor total' : 'sinal'}: {brl(b.deposit_amount)}</h2>
          {b.pix_key ? (
            <PixPagamento chave={b.pix_key} nome={b.pix_name || 'TudoAi Delivery'} cidade={b.pix_city || 'Angra dos Reis'} valor={b.deposit_amount} txid={b.txid ?? undefined} />
          ) : <p className="mt-2">Chame a gente no WhatsApp para receber a chave Pix.</p>}
          <p className="mt-3 text-sm">Depois do pagamento, a confirmação é feita por nós. Pode mandar o comprovante no WhatsApp.</p>
        </section>
      )}

      <section className="mt-6 rounded-2xl border border-linha bg-card p-5">
        <h2 className="text-xl font-extrabold">Resumo</h2>
        <p className="mt-1">{dateBR(b.event_date)} às {b.event_time.slice(0, 5)} · {b.address}</p>
        <ul className="mt-3 space-y-1">{b.items.map((i, n) => <li key={n} className="flex justify-between"><span>{i.qty}× {i.name}{i.details && <span className="block text-sm text-suave">{i.details}</span>}</span><span>{brl(i.unit_price * i.qty)}</span></li>)}</ul>
        {!!b.discount && <p className="mt-2 flex justify-between font-bold text-verde"><span>Desconto ({b.coupon_code})</span><span>− {brl(b.discount)}</span></p>}
        <p className="mt-2 flex justify-between"><span>Taxa de entrega</span><span>{b.delivery_fee > 0 ? brl(b.delivery_fee) : 'Grátis'}</span></p>
        <p className="mt-1 flex justify-between"><span>Pagamento</span><span className="font-bold">{pagamentoTexto}{b.deposit_paid ? ' · Pago ✔' : ''}</span></p>
        <p className="mt-1 flex justify-between text-lg font-extrabold"><span>Total</span><span>{brl(b.total)}</span></p>
      </section>

      <div className="mt-6 flex flex-wrap gap-3">
        {/* O botão muda com o status: o pedido só é "enviado" à loja enquanto está pendente. */}
        {acompanhar && <a className="btn-verde" href={waLink(numeroAviso, mensagemAcompanhar(numero))}>Acompanhar meu pedido no WhatsApp</a>}
        {!acompanhar && b.status === 'pendente' && <a className="btn-verde" href={waLink(wa, msg)}>Enviar meu pedido para a loja no WhatsApp</a>}
        {!acompanhar && b.status === 'aguardando_sinal' && <a className="btn-verde" href={waLink(wa, msgComprovante)}>Enviar comprovante do {integral ? 'pagamento' : 'sinal'}</a>}
        {!acompanhar && ['confirmado', 'realizado', 'recusado', 'cancelado'].includes(b.status) && <a className="btn-verde" href={waLink(wa, msgContato)}>Falar com a loja</a>}
        <button type="button" className="btn btn-claro" onClick={() => {
          navigator.clipboard?.writeText(location.href).then(() => { setCopiado(true); setTimeout(() => setCopiado(false), 2500) }, () => undefined)
        }}>{copiado ? 'Link copiado ✔' : 'Copiar link do pedido'}</button>
        <Link className="btn btn-claro" to={href('/catalogo')}>Ver catálogo</Link>
      </div>
      <p className="mt-4 text-sm text-suave">Este pedido fica salvo neste aparelho: é só abrir o site e tocar em “Acompanhar meu pedido”. O link é só seu e mostra o status em tempo real; copie ou envie pelo WhatsApp para abrir em outro aparelho.</p>
    </main>
  )
}
