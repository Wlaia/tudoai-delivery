import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bell, BellOff, Calendar, Columns3, LayoutGrid, List, Plus, RefreshCw } from 'lucide-react'
import { useStore } from '@/features/store/StoreContext'
import { brl, dateBR, formatPagamento } from '@/lib/format'
import { listBookings, type AdminBooking } from './adminApi'
import { AcoesPedido } from './AcoesPedido'
import { CalendarioPedidos } from './CalendarioPedidos'
import { Carregando, Falha, Selo, Titulo } from './ui'
import type { BookingStatus } from '@/types'

const ABAS: { k: string; t: string; f: (s: BookingStatus) => boolean }[] = [
  { k: 'pend', t: 'Pendentes', f: (s) => s === 'pendente' },
  { k: 'sinal', t: 'Em produção', f: (s) => s === 'aguardando_sinal' },
  { k: 'conf', t: 'Em entrega', f: (s) => s === 'confirmado' },
  { k: 'real', t: 'Entregues', f: (s) => s === 'realizado' },
  { k: 'todos', t: 'Todos', f: () => true },
]

const COLUNAS: { k: BookingStatus; titulo: string; cor: string }[] = [
  { k: 'pendente', titulo: 'Novos pedidos', cor: 'border-t-4 border-t-amarelo' },
  { k: 'aguardando_sinal', titulo: 'Em produção', cor: 'border-t-4 border-t-laranja' },
  { k: 'confirmado', titulo: 'Saiu p/ entrega', cor: 'border-t-4 border-t-[#2F7D4F]' },
  { k: 'realizado', titulo: 'Entregues', cor: 'border-t-4 border-t-linha' },
]

type Vista = 'painel' | 'lista' | 'cards' | 'calendario'
const VISTAS: [Vista, string, typeof Columns3][] = [
  ['painel', 'Painel', Columns3],
  ['lista', 'Lista', List],
  ['cards', 'Cards', LayoutGrid],
  ['calendario', 'Agenda', Calendar],
]
const CHAVE_VISTA = 'tudoai-vista-pedidos'
const vistaSalva = (): Vista => {
  try {
    const v = localStorage.getItem(CHAVE_VISTA)
    return VISTAS.some(([k]) => k === v) ? (v as Vista) : 'painel'
  } catch {
    return 'painel'
  }
}

/** Toca um aviso sonoro curto quando entra pedido novo (sem arquivo externo). */
function tocarAlerta() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(880, ctx.currentTime)
    osc.frequency.setValueAtTime(1174, ctx.currentTime + 0.12)
    gain.gain.setValueAtTime(0.15, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.4)
  } catch {
    /* navegador bloqueou áudio automático */
  }
}

export function CartaoPedido({
  b,
  onChanged,
  quadrado = false,
  painel = false,
}: {
  b: AdminBooking
  onChanged: () => void
  quadrado?: boolean
  painel?: boolean
}) {
  const { href } = useStore()
  const itens = b.booking_items.map((i) => `${i.qty}× ${i.name.replace(' (exemplo)', '')}`).join(', ')
  const pago = Boolean(b.balance_paid || b.deposit_paid)
  return (
    <article
      className={`rounded-2xl border border-linha/80 bg-card p-3 shadow-sm ${
        quadrado ? 'flex h-full min-h-[10.5rem] flex-col' : ''
      } ${b.status === 'pendente' && painel ? 'ring-2 ring-amarelo/70' : ''}`}
    >
      <Link to={href(`/admin/pedidos/${b.id}`)} className={`block ${quadrado ? 'flex-1' : ''}`}>
        <div className={`flex gap-2 ${quadrado ? 'flex-col items-start gap-1' : 'items-center justify-between'}`}>
          {quadrado && <Selo s={b.status} pequeno />}
          <p className="min-w-0 max-w-full truncate font-extrabold">{b.customers.name}</p>
          {!quadrado && !painel && <Selo s={b.status} pequeno />}
          {painel && (
            <span className="shrink-0 text-xs font-bold text-suave">#{b.token.slice(0, 6).toUpperCase()}</span>
          )}
        </div>
        <div className={quadrado ? '' : 'mt-0.5 flex items-baseline justify-between gap-2'}>
          <p className="text-xs font-bold text-laranja">
            {dateBR(b.event_date)} · {b.event_time.slice(0, 5)}
          </p>
          <p className="text-sm font-extrabold">
            {brl(b.total)}
            {pago && <span className="ml-1.5 text-xs font-bold text-verde">· Pago ✔</span>}
          </p>
        </div>
        <p className={`mt-1 text-xs text-tinta ${quadrado || painel ? 'line-clamp-2' : 'truncate'}`}>{itens}</p>
        {painel && (
          <p className="mt-1 truncate text-[11px] text-suave">
            {formatPagamento(b.payment_method, b.change_for)} · {b.address}
          </p>
        )}
      </Link>
      <div className="mt-2.5 empty:hidden">
        <AcoesPedido b={b} onChanged={onChanged} compacto />
      </div>
    </article>
  )
}

export function Pedidos() {
  const { href } = useStore()
  const [aba, setAba] = useState('pend')
  const [vista, setVista] = useState<Vista>(vistaSalva)
  const [som, setSom] = useState(true)
  const [estado, setEstado] = useState<'loading' | 'error' | 'ok'>('loading')
  const [dados, setDados] = useState<AdminBooking[]>([])
  const [atualizadoEm, setAtualizadoEm] = useState<string>('')
  const prevPendIds = useRef<Set<string> | null>(null)

  const trocar = (v: Vista) => {
    setVista(v)
    try {
      localStorage.setItem(CHAVE_VISTA, v)
    } catch {
      /* modo privado */
    }
  }

  const carregar = useCallback(
    async (silencioso = false) => {
      if (!silencioso) setEstado('loading')
      try {
        const lista = await listBookings()
        const pendAtual = new Set(lista.filter((b) => b.status === 'pendente').map((b) => b.id))
        if (prevPendIds.current !== null) {
          const entrouNovo = [...pendAtual].some((id) => !prevPendIds.current!.has(id))
          if (entrouNovo && som) tocarAlerta()
        }
        prevPendIds.current = pendAtual
        setDados(lista)
        setEstado('ok')
        const agora = new Date()
        setAtualizadoEm(`${String(agora.getHours()).padStart(2, '0')}:${String(agora.getMinutes()).padStart(2, '0')}:${String(agora.getSeconds()).padStart(2, '0')}`)
      } catch {
        if (!silencioso) setEstado('error')
      }
    },
    [som],
  )

  useEffect(() => {
    void carregar(false)
    const id = setInterval(() => void carregar(true), 10000)
    return () => clearInterval(id)
  }, [carregar])

  const f = ABAS.find((a) => a.k === aba)!.f

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <Titulo>Pedidos</Titulo>
          <p className="-mt-3 flex items-center gap-1.5 text-xs text-suave">
            <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-verde" aria-hidden="true" />
            Ao vivo (10s){atualizadoEm && ` · atualizado às ${atualizadoEm}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={href('/admin/pdv')}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-full bg-laranja px-3 text-xs font-extrabold text-white"
          >
            <Plus size={14} /> PDV
          </Link>
          <button
            type="button"
            onClick={() => setSom((s) => !s)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-linha bg-card px-3 text-xs font-bold text-tinta"
          >
            {som ? <Bell size={14} /> : <BellOff size={14} />}
            {som ? 'Som ligado' : 'Mudo'}
          </button>
          <button
            type="button"
            onClick={() => void carregar(true)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-linha bg-card px-3 text-xs font-bold text-tinta"
          >
            <RefreshCw size={14} />
            Atualizar
          </button>
        </div>
      </div>

      <div role="group" aria-label="Forma de ver os pedidos" className="mb-3 grid grid-cols-4 gap-1 rounded-full border border-linha bg-card p-1">
        {VISTAS.map(([k, t, Icone]) => (
          <button
            key={k}
            aria-pressed={vista === k}
            onClick={() => trocar(k)}
            className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-full text-xs font-bold sm:text-sm ${vista === k ? 'bg-tinta text-creme' : 'text-tinta'}`}
          >
            <Icone size={14} />
            {t}
          </button>
        ))}
      </div>

      {vista === 'calendario' && (estado === 'ok' ? <CalendarioPedidos bookings={dados} /> : estado === 'error' ? <Falha onRetry={() => void carregar(false)} /> : <Carregando />)}

      {vista === 'painel' && estado === 'loading' && <Carregando />}
      {vista === 'painel' && estado === 'error' && <Falha onRetry={() => void carregar(false)} />}
      {vista === 'painel' && estado === 'ok' && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          {COLUNAS.map((col) => {
            const itens = dados
              .filter((b) => b.status === col.k)
              .sort((a, b) => b.created_at.localeCompare(a.created_at))
            return (
              <section key={col.k} className={`rounded-2xl border border-linha bg-creme/60 p-3 ${col.cor}`}>
                <header className="mb-2.5 flex items-center justify-between gap-2">
                  <h2 className="text-sm font-black uppercase tracking-wide">{col.titulo}</h2>
                  <span className="rounded-full bg-tinta px-2.5 py-0.5 text-xs font-extrabold text-creme">
                    {itens.length}
                  </span>
                </header>
                {itens.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-linha p-4 text-center text-xs text-suave">
                    Nenhum pedido aqui
                  </p>
                ) : (
                  <ul className="space-y-2.5">
                    {itens.map((b) => (
                      <li key={b.id} className="min-w-0">
                        <CartaoPedido b={b} onChanged={() => void carregar(true)} painel />
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )
          })}
        </div>
      )}

      {(vista === 'lista' || vista === 'cards') && (
        <>
          <div role="tablist" aria-label="Filtrar pedidos" className="mb-3 flex gap-1.5 overflow-x-auto pb-1">
            {ABAS.map((a) => (
              <button
                key={a.k}
                role="tab"
                aria-selected={aba === a.k}
                onClick={() => setAba(a.k)}
                className={`min-h-[36px] shrink-0 rounded-full border-2 px-3 text-sm font-bold ${aba === a.k ? 'border-laranja bg-laranja text-white' : 'border-linha bg-card'}`}
              >
                {a.t}
              </button>
            ))}
          </div>
          {estado === 'loading' && <Carregando />}
          {estado === 'error' && <Falha onRetry={() => void carregar(false)} />}
          {estado === 'ok' &&
            (() => {
              const lista = dados.filter((b) => f(b.status))
              return lista.length === 0 ? (
                <p className="rounded-festa bg-card p-6 text-center">Nenhum pedido aqui.</p>
              ) : (
                <ul className={vista === 'cards' ? 'grid grid-cols-2 gap-2 lg:grid-cols-3' : 'space-y-2'}>
                  {lista.map((b) => (
                    <li key={b.id} className="min-w-0 has-[textarea]:col-span-full">
                      <CartaoPedido b={b} onChanged={() => void carregar(true)} quadrado={vista === 'cards'} />
                    </li>
                  ))}
                </ul>
              )
            })()}
        </>
      )}
    </>
  )
}
