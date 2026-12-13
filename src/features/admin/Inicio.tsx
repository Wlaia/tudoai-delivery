import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { useStore } from '@/features/store/StoreContext'
import { brl, todayISO } from '@/lib/format'
import { listBookings } from './adminApi'
import { Carregando, Falha, Selo, Titulo } from './ui'
import { useAsync } from './useAsync'

export function Inicio() {
  const { href } = useStore()
  const r = useAsync(listBookings)
  if (r.status === 'loading') return <><Titulo>Início</Titulo><Carregando /></>
  if (r.status === 'error') return <Falha onRetry={r.recarregar} />
  const hoje = todayISO()
  const pend = r.data.filter((b) => b.status === 'pendente')
  const deHoje = r.data.filter((b) => b.event_date === hoje && !['recusado', 'cancelado'].includes(b.status))
  const totalHoje = deHoje.reduce((s, b) => s + b.total, 0)
  const card = 'rounded-2xl border border-linha bg-card p-4 shadow-sm'
  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-2">
        <Titulo>Início</Titulo>
        <Link to={href('/admin/pdv')} className="btn min-h-[40px] gap-1.5 px-4 text-sm">
          <Plus size={16} /> Novo pedido (PDV)
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Link to={href('/admin/pedidos')} className={`${card} ${pend.length ? 'bg-amarelo text-[#16130f]' : ''}`}>
          <p className="text-4xl font-extrabold">{pend.length}</p>
          <p className="font-bold">pedidos pendentes</p>
        </Link>
        <div className={card}>
          <p className="text-4xl font-extrabold">{deHoje.length}</p>
          <p className="font-bold">pedidos hoje</p>
        </div>
        <div className={`${card} col-span-2`}>
          <p className="text-3xl font-extrabold">{brl(totalHoje)}</p>
          <p className="font-bold">total em pedidos hoje</p>
        </div>
      </div>
      <h2 className="mb-2 mt-6 text-xl font-extrabold">Pedidos de hoje</h2>
      {deHoje.length === 0 ? (
        <p className="rounded-2xl border border-linha bg-card p-6 text-center text-suave">Nenhum pedido hoje ainda.</p>
      ) : (
        <ul className="space-y-2">
          {deHoje.map((b) => (
            <li key={b.id}>
              <Link to={href(`/admin/pedidos/${b.id}`)} className="flex min-h-[44px] items-center justify-between gap-2 rounded-2xl border border-linha bg-card p-4">
                <span><b>{b.event_time.slice(0, 5)}</b> · {b.customers.name}</span>
                <Selo s={b.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
