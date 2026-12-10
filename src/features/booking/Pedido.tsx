import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { Carregando, Vazio } from '@/components/Estados'
import { Confete } from '@/components/Confete'
import { PixPagamento } from './PixPagamento'
import { loadBooking } from '@/lib/api'
import { esquecerPedido, guardarPedido } from '@/lib/meusPedidos'
import { comEscolhas, brl, dateBR, waLink } from '@/lib/format'
import { useCatalogState } from '@/features/catalog/CatalogContext'
import type { BookingStatus, BookingView } from '@/types'

const TEXTO: Record<BookingStatus, { t: string; d: string }> = {
  pendente: { t: 'Pré-reserva enviada', d: 'Estamos analisando. Você receberá a resposta pelo WhatsApp e aqui nesta página.' },
  aguardando_sinal: { t: 'Pedido aceito! Falta o sinal', d: 'Pague o sinal para garantir a sua data.' },
  confirmado: { t: 'Reserva confirmada 🎉', d: 'Sua data está garantida. Nos vemos na festa!' },
  realizado: { t: 'Evento realizado', d: 'Obrigada por festejar com a gente!' },
  recusado: { t: 'Não conseguimos atender esse pedido', d: 'Veja o motivo abaixo e fale com a gente para ajustar.' },
  cancelado: { t: 'Pedido cancelado', d: 'Se foi engano, chame no WhatsApp.' },
}
const ETAPAS: BookingStatus[] = ['pendente', 'aguardando_sinal', 'confirmado', 'realizado']
const NOMES = ['Análise', 'Sinal', 'Confirmado', 'Realizado']

/** Verde com ✓ = já passou; laranja = onde o pedido está esperando; cinza = ainda vem. */
function BarraProgresso({ etapa, status, integral }: { etapa: number; status: BookingStatus; integral: boolean }) {
  const nomes = integral ? NOMES.map((n) => n === 'Sinal' ? 'Pagamento' : n) : NOMES
  // confirmado e realizado já aconteceram: a própria etapa conta como feita
  const feitas = status === 'confirmado' || status === 'realizado' ? etapa + 1 : etapa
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
              <span aria-hidden className={`flex h-10 w-10 items-center justify-center rounded-full text-base font-extrabold ${feita ? 'bg-[#2F7D4F] text-white' : atual ? 'bg-laranja text-white ring-4 ring-laranja/30' : 'border-2 border-tinta/20 bg-white text-tinta/50'}`}>
                {feita ? '✓' : n + 1}
              </span>
              <span className={atual ? 'font-extrabold text-laranja' : feita ? 'font-bold' : 'text-tinta/60'}>{nome}</span>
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
  const wa = cat.status === 'ok' ? cat.catalog.settings.whatsapp : '5524999034081'
  const [b, setB] = useState<BookingView | null | undefined>(undefined)
  const [copiado, setCopiado] = useState(false)

  useEffect(() => {
    let vivo = true
    const buscar = () => loadBooking(token).then((v) => { if (!vivo) return; setB(v); if (v) guardarPedido(token, v.event_date); else esquecerPedido(token) }, () => vivo && setB((x) => x ?? null))
    buscar()
    const id = setInterval(buscar, 10000) // acompanha mudanças de status
    return () => { vivo = false; clearInterval(id) }
  }, [token])

  if (b === undefined) return <Carregando />
  if (b === null) return <main className="mx-auto max-w-md px-5 py-16"><Vazio>Pedido não encontrado. Confira o link ou <Link className="font-bold underline" to="/">volte ao início</Link>.</Vazio></main>

  // festa para hoje/amanhã (ou sinal de 100%): o banco grava o sinal igual ao total
  const integral = b.total > 0 && b.deposit_amount >= b.total
  const tx = integral && b.status === 'aguardando_sinal' ? { t: 'Pedido aceito! Falta o pagamento', d: 'Pague o valor total para garantir a sua data.' } : TEXTO[b.status]
  const msg = `Olá! Acabei de fazer uma pré-reserva para ${dateBR(b.event_date)} às ${b.event_time.slice(0, 5)}.\n` +
    b.items.map((i) => `• ${i.qty}x ${comEscolhas(i)}`).join('\n') + `\nTotal estimado: ${brl(b.total)}\nAcompanhar: ${location.href}`
  const msgComprovante = `Olá! Segue o comprovante do ${integral ? 'pagamento' : 'sinal'} do meu pedido para ${dateBR(b.event_date)} (${b.customer_name}).
Acompanhar: ${location.href}`
  const msgContato = `Olá! Sobre o meu pedido para ${dateBR(b.event_date)} (${b.customer_name}).
Acompanhar: ${location.href}`
  const etapa = ETAPAS.indexOf(b.status)

  return (
    <main className="mx-auto max-w-2xl px-5 py-8">
      {(state as { novo?: boolean } | null)?.novo && b.status === 'pendente' && <Confete />}
      <p className="font-bold text-laranja">Olá, {b.customer_name.split(' ')[0]}!</p>
      <h1 className="text-3xl font-extrabold" aria-live="polite">{tx.t}</h1>
      <p className="mt-2">{tx.d}</p>

      {etapa >= 0 && <BarraProgresso etapa={etapa} status={b.status} integral={integral} />}

      {b.status === 'recusado' && b.decline_reason && <p className="mt-4 rounded-festa bg-white p-4"><b>Motivo:</b> {b.decline_reason}</p>}

      {b.status === 'aguardando_sinal' && (
        <section className="mt-6 rounded-festa bg-amarelo/40 p-5">
          <h2 className="text-xl font-extrabold">Pagar o {integral ? 'valor total' : 'sinal'}: {brl(b.deposit_amount)}</h2>
          {b.pix_key ? (
            <PixPagamento chave={b.pix_key} nome={b.pix_name || 'Bem Me Quer Festas'} cidade={b.pix_city || 'Angra dos Reis'} valor={b.deposit_amount} txid={b.txid ?? undefined} />
          ) : <p className="mt-2">Chame a gente no WhatsApp para receber a chave Pix.</p>}
          <p className="mt-3 text-sm">Depois do pagamento, a confirmação é feita por nós. Pode mandar o comprovante no WhatsApp.</p>
        </section>
      )}

      <section className="mt-6 rounded-festa bg-white p-5">
        <h2 className="text-xl font-extrabold">Resumo</h2>
        <p className="mt-1">{dateBR(b.event_date)} às {b.event_time.slice(0, 5)} · {b.address}</p>
        <ul className="mt-3 space-y-1">{b.items.map((i, n) => <li key={n} className="flex justify-between"><span>{i.qty}× {i.name}{i.details && <span className="block text-sm text-tinta/70">{i.details}</span>}</span><span>{brl(i.unit_price * i.qty)}</span></li>)}</ul>
        <p className="mt-2 flex justify-between"><span>Deslocamento</span><span>{brl(b.delivery_fee)}</span></p>
        <p className="mt-1 flex justify-between text-lg font-extrabold"><span>Total</span><span>{brl(b.total)}</span></p>
      </section>

      <div className="mt-6 flex flex-wrap gap-3">
        {/* O botão muda com o status: o pedido só é "enviado" à loja enquanto está pendente. */}
        {b.status === 'pendente' && <a className="btn" href={waLink(wa, msg)}>Enviar meu pedido para a loja no WhatsApp</a>}
        {b.status === 'aguardando_sinal' && <a className="btn" href={waLink(wa, msgComprovante)}>Enviar comprovante do {integral ? 'pagamento' : 'sinal'}</a>}
        {['confirmado', 'realizado', 'recusado', 'cancelado'].includes(b.status) && <a className="btn" href={waLink(wa, msgContato)}>Falar com a loja</a>}
        <button type="button" className="btn btn-claro" onClick={() => {
          navigator.clipboard?.writeText(location.href).then(() => { setCopiado(true); setTimeout(() => setCopiado(false), 2500) }, () => undefined)
        }}>{copiado ? 'Link copiado ✔' : 'Copiar link do pedido'}</button>
        <Link className="btn btn-claro" to="/catalogo">Ver catálogo</Link>
      </div>
      <p className="mt-4 text-sm text-tinta/70">Este pedido fica salvo neste aparelho: é só abrir o site e tocar em “Acompanhar meu pedido”. O link é só seu e mostra o status em tempo real; copie ou envie pelo WhatsApp para abrir em outro aparelho.</p>
    </main>
  )
}
