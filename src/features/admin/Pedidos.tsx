import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '@/features/store/StoreContext'
import { brl, dateBR } from '@/lib/format'
import { listBookings, type AdminBooking } from './adminApi'
import { AcoesPedido } from './AcoesPedido'
import { CalendarioPedidos } from './CalendarioPedidos'
import { Carregando, Falha, Selo, Titulo } from './ui'
import { useAsync } from './useAsync'
import type { BookingStatus } from '@/types'

const ABAS: { k: string; t: string; f: (s: BookingStatus) => boolean }[] = [
  { k: 'pend', t: 'Pendentes', f: (s) => s === 'pendente' },
  { k: 'sinal', t: 'Em produção', f: (s) => s === 'aguardando_sinal' },
  { k: 'conf', t: 'Em entrega', f: (s) => s === 'confirmado' },
  { k: 'real', t: 'Entregues', f: (s) => s === 'realizado' },
  { k: 'todos', t: 'Todos', f: () => true },
]

type Vista = 'lista' | 'cards' | 'calendario'
const VISTAS: [Vista, string][] = [['lista', '☰ Lista'], ['cards', '▦ Cards'], ['calendario', '📅 Calendário']]
const CHAVE_VISTA = 'bmq-vista-pedidos'
const vistaSalva = (): Vista => {
  try { const v = localStorage.getItem(CHAVE_VISTA); return VISTAS.some(([k]) => k === v) ? v as Vista : 'lista' } catch { return 'lista' }
}

export function CartaoPedido({ b, onChanged, quadrado = false }: { b: AdminBooking; onChanged: () => void; quadrado?: boolean }) {
  const { href } = useStore()
  const itens = b.booking_items.map((i) => `${i.qty}× ${i.name.replace(' (exemplo)', '')}`).join(', ')
  return (
    <article className={`rounded-2xl bg-card p-3 shadow-sm ${quadrado ? 'flex h-full min-h-[10.5rem] flex-col' : ''}`}>
      <Link to={href(`/admin/pedidos/${b.id}`)} className={`block ${quadrado ? 'flex-1' : ''}`}>
        <div className={`flex gap-2 ${quadrado ? 'flex-col items-start gap-1' : 'items-center justify-between'}`}>
          {quadrado && <Selo s={b.status} pequeno />}
          <p className="min-w-0 max-w-full truncate font-extrabold">{b.customers.name}</p>
          {!quadrado && <Selo s={b.status} pequeno />}
        </div>
        <div className={quadrado ? '' : 'flex items-baseline justify-between gap-2'}>
          <p className="text-sm font-bold text-laranja">{dateBR(b.event_date)} · {b.event_time.slice(0, 5)}</p>
          <p className="text-sm font-extrabold">{brl(b.total)}{(b.balance_paid || b.deposit_paid) && <span className="ml-1.5 text-xs font-bold text-verde">· Pago ✔</span>}</p>
        </div>
        <p className={`text-xs text-suave ${quadrado ? 'line-clamp-2' : 'truncate'}`}>{itens}</p>
      </Link>
      <div className="mt-2 empty:hidden"><AcoesPedido b={b} onChanged={onChanged} compacto /></div>
    </article>
  )
}

export function Pedidos() {
  const [aba, setAba] = useState('pend')
  const [vista, setVista] = useState<Vista>(vistaSalva)
  const trocar = (v: Vista) => { setVista(v); try { localStorage.setItem(CHAVE_VISTA, v) } catch { /* modo privado */ } }
  const lendo = vista !== 'calendario'
  const r = useAsync(listBookings)
  const f = ABAS.find((a) => a.k === aba)!.f
  return (
    <>
      <Titulo>Pedidos</Titulo>
      <div role="group" aria-label="Forma de ver os pedidos" className="mb-2 grid grid-cols-3 gap-1 rounded-full bg-card p-1">
        {VISTAS.map(([k, t]) => (
          <button key={k} aria-pressed={vista === k} onClick={() => trocar(k)}
            className={`min-h-[36px] rounded-full text-sm font-bold ${vista === k ? 'bg-tinta text-creme' : ''}`}>{t}</button>
        ))}
      </div>
      {vista === 'calendario' && (r.status === 'ok' ? <CalendarioPedidos bookings={r.data} /> : r.status === 'error' ? <Falha onRetry={r.recarregar} /> : <Carregando />)}
      {lendo && <div role="tablist" aria-label="Filtrar pedidos" className="mb-3 flex gap-1.5 overflow-x-auto pb-1">
        {ABAS.map((a) => (
          <button key={a.k} role="tab" aria-selected={aba === a.k} onClick={() => setAba(a.k)}
            className={`min-h-[36px] shrink-0 rounded-full border-2 px-3 text-sm font-bold ${aba === a.k ? 'border-laranja bg-laranja text-white' : 'border-linha bg-card'}`}>{a.t}</button>
        ))}
      </div>}
      {lendo && r.status === 'loading' && <Carregando />}
      {lendo && r.status === 'error' && <Falha onRetry={r.recarregar} />}
      {lendo && r.status === 'ok' && (() => {
        const lista = r.data.filter((b) => f(b.status))
        return lista.length === 0 ? <p className="rounded-festa bg-card p-6 text-center">Nenhum pedido aqui.</p>
          : <ul className={vista === 'cards' ? 'grid grid-cols-2 gap-2 lg:grid-cols-3' : 'space-y-2'}>
              {/* ao abrir o formulário de recusa, o card ocupa a linha inteira */}
              {lista.map((b) => <li key={b.id} className="min-w-0 has-[textarea]:col-span-full"><CartaoPedido b={b} onChanged={r.recarregar} quadrado={vista === 'cards'} /></li>)}
            </ul>
      })()}
    </>
  )
}
