import { Link } from 'react-router-dom'
import { useStore } from '@/features/store/StoreContext'
import { brl, dateBR, todayISO } from '@/lib/format'
import { computeFinance } from '@/lib/finance'
import { listBookings } from './adminApi'
import { Carregando, Falha, Selo, Titulo } from './ui'
import { useAsync } from './useAsync'

export function Inicio() {
  const { href } = useStore()
  const r = useAsync(listBookings)
  if (r.status === 'loading') return <><Titulo>Início</Titulo><Carregando /></>
  if (r.status === 'error') return <Falha onRetry={r.recarregar} />
  const hoje = todayISO()
  const d = new Date(); d.setDate(d.getDate() + 7)
  const fim = todayISO(d)
  const pend = r.data.filter((b) => b.status === 'pendente')
  const semana = r.data.filter((b) => ['aguardando_sinal', 'confirmado'].includes(b.status) && b.event_date >= hoje && b.event_date <= fim)
  const fin = computeFinance(r.data.map((b) => ({ ...b, items: b.booking_items })), hoje.slice(0, 7))
  const card = 'rounded-festa bg-card p-4 shadow-sm'
  return (
    <>
      <Titulo>Início</Titulo>
      <div className="grid grid-cols-2 gap-3">
        <Link to={href('/admin/pedidos')} className={`${card} ${pend.length ? 'bg-amarelo text-[#16130f]' : ''}`}>
          <p className="text-4xl font-extrabold">{pend.length}</p><p className="font-bold">pedidos pendentes</p>
        </Link>
        <div className={card}><p className="text-4xl font-extrabold">{semana.length}</p><p className="font-bold">eventos nos próximos 7 dias</p></div>
        <div className={`${card} col-span-2`}><p className="text-3xl font-extrabold">{brl(fin.aReceber)}</p><p className="font-bold">a receber dos eventos confirmados</p></div>
      </div>
      <h2 className="mb-2 mt-6 text-xl font-extrabold">Próximos eventos</h2>
      {semana.length === 0 ? <p className="rounded-festa bg-card p-6 text-center">Nenhum evento nos próximos 7 dias.</p> : (
        <ul className="space-y-2">{semana.map((b) => (
          <li key={b.id}><Link to={href(`/admin/pedidos/${b.id}`)} className="flex min-h-[44px] items-center justify-between gap-2 rounded-festa bg-card p-4">
            <span><b>{dateBR(b.event_date)}</b> · {b.customers.name}</span><Selo s={b.status} />
          </Link></li>
        ))}</ul>
      )}
    </>
  )
}
