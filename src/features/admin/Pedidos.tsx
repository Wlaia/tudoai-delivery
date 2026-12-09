import { useState } from 'react'
import { Link } from 'react-router-dom'
import { brl, dateBR } from '@/lib/format'
import { listBookings, type AdminBooking } from './adminApi'
import { AcoesPedido } from './AcoesPedido'
import { CalendarioPedidos } from './CalendarioPedidos'
import { Carregando, Falha, Selo, Titulo } from './ui'
import { useAsync } from './useAsync'
import type { BookingStatus } from '@/types'

const ABAS: { k: string; t: string; f: (s: BookingStatus) => boolean }[] = [
  { k: 'pend', t: 'Pendentes', f: (s) => s === 'pendente' },
  { k: 'sinal', t: 'Sinal', f: (s) => s === 'aguardando_sinal' },
  { k: 'conf', t: 'Confirmados', f: (s) => s === 'confirmado' },
  { k: 'todos', t: 'Todos', f: () => true },
]

export function CartaoPedido({ b, onChanged }: { b: AdminBooking; onChanged: () => void }) {
  return (
    <article className="rounded-festa bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <Link to={`/admin/pedidos/${b.id}`} className="block min-h-[44px] flex-1">
          <p className="text-lg font-extrabold">{b.customers.name}</p>
          <p className="font-bold text-laranja">{dateBR(b.event_date)} às {b.event_time.slice(0, 5)}</p>
        </Link>
        <Selo s={b.status} />
      </div>
      <p className="mt-1 text-sm">{b.booking_items.map((i) => `${i.qty}× ${i.name}`).join(', ')}</p>
      <p className="mt-1 font-bold">{brl(b.total)}</p>
      <div className="mt-3"><AcoesPedido b={b} onChanged={onChanged} /></div>
    </article>
  )
}

export function Pedidos() {
  const [aba, setAba] = useState('pend')
  const [vista, setVista] = useState<'lista' | 'calendario'>('lista')
  const r = useAsync(listBookings)
  const f = ABAS.find((a) => a.k === aba)!.f
  return (
    <>
      <Titulo>Pedidos</Titulo>
      <div role="group" aria-label="Forma de ver os pedidos" className="mb-3 grid grid-cols-2 gap-2">
        {([['lista', 'Lista'], ['calendario', 'Calendário']] as const).map(([k, t]) => (
          <button key={k} aria-pressed={vista === k} onClick={() => setVista(k)}
            className={`min-h-[48px] rounded-full border-2 font-bold ${vista === k ? 'border-tinta bg-tinta text-creme' : 'border-tinta/20 bg-white'}`}>{t}</button>
        ))}
      </div>
      {vista === 'calendario' && (r.status === 'ok' ? <CalendarioPedidos bookings={r.data} /> : r.status === 'error' ? <Falha onRetry={r.recarregar} /> : <Carregando />)}
      {vista === 'lista' && <div role="tablist" aria-label="Filtrar pedidos" className="mb-4 flex gap-2 overflow-x-auto pb-1">
        {ABAS.map((a) => (
          <button key={a.k} role="tab" aria-selected={aba === a.k} onClick={() => setAba(a.k)}
            className={`min-h-[44px] shrink-0 rounded-full border-2 px-4 font-bold ${aba === a.k ? 'border-laranja bg-laranja text-white' : 'border-tinta/20 bg-white'}`}>{a.t}</button>
        ))}
      </div>}
      {vista === 'lista' && r.status === 'loading' && <Carregando />}
      {vista === 'lista' && r.status === 'error' && <Falha onRetry={r.recarregar} />}
      {vista === 'lista' && r.status === 'ok' && (() => {
        const lista = r.data.filter((b) => f(b.status))
        return lista.length === 0 ? <p className="rounded-festa bg-white p-6 text-center">Nenhum pedido aqui.</p>
          : <ul className="space-y-3">{lista.map((b) => <li key={b.id}><CartaoPedido b={b} onChanged={r.recarregar} /></li>)}</ul>
      })()}
    </>
  )
}
