import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '@/features/store/StoreContext'
import { MESES, monthMatrix } from '@/lib/calendar'
import { dateBR, todayISO } from '@/lib/format'
import { addBlocked, adminFriendly, listAllItems, listBlocked, listBookings, removeBlocked } from './adminApi'
import { Carregando, Falha, Selo, Titulo } from './ui'
import { useAsync } from './useAsync'

export function Agenda() {
  const { href } = useStore()
  const hoje = todayISO()
  const [ano, setAno] = useState(Number(hoje.slice(0, 4)))
  const [mes, setMes] = useState(Number(hoje.slice(5, 7)) - 1)
  const [dia, setDia] = useState(hoje)
  const [motivo, setMotivo] = useState('')
  const [itemId, setItemId] = useState('')
  const [erro, setErro] = useState('')
  const r = useAsync(async () => ({ bs: await listBookings(), bl: await listBlocked(), itens: await listAllItems() }))
  const matriz = useMemo(() => monthMatrix(ano, mes), [ano, mes])

  const navegar = (delta: number) => {
    const d = new Date(ano, mes + delta, 1); setAno(d.getFullYear()); setMes(d.getMonth())
  }
  if (r.status === 'loading') return <><Titulo>Agenda</Titulo><Carregando /></>
  if (r.status === 'error') return <Falha onRetry={r.recarregar} />
  const { bs, bl, itens } = r.data
  const ativos = bs.filter((b) => ['pendente', 'aguardando_sinal', 'confirmado'].includes(b.status))
  const doDia = ativos.filter((b) => b.event_date === dia)
  const bloqueiosDia = bl.filter((x) => x.day === dia)

  const bloquear = async () => {
    setErro('')
    try { await addBlocked(dia, itemId || null, motivo.trim()); setMotivo(''); r.recarregar() } catch (e) { setErro(adminFriendly(e)) }
  }
  return (
    <>
      <Titulo>Agenda</Titulo>
      <div className="mb-2 flex items-center justify-between">
        <button className="h-11 w-11 rounded-full bg-card text-xl font-bold" aria-label="Mês anterior" onClick={() => navegar(-1)}>‹</button>
        <h2 className="text-lg font-extrabold" aria-live="polite">{MESES[mes]} {ano}</h2>
        <button className="h-11 w-11 rounded-full bg-card text-xl font-bold" aria-label="Próximo mês" onClick={() => navegar(1)}>›</button>
      </div>
      <table className="w-full table-fixed border-separate border-spacing-1 text-center" aria-label={`Calendário de ${MESES[mes]} ${ano}`}>
        <thead><tr>{['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d, i) => <th key={i} className="text-sm" scope="col">{d}</th>)}</tr></thead>
        <tbody>
          {matriz.map((sem, i) => (
            <tr key={i}>{sem.map((d, j) => {
              if (!d) return <td key={j} />
              const n = ativos.filter((b) => b.event_date === d).length
              const bloq = bl.some((x) => x.day === d)
              return (
                <td key={j}>
                  <button onClick={() => setDia(d)} aria-pressed={d === dia}
                    aria-label={`${dateBR(d)}${n ? `, ${n} evento(s)` : ''}${bloq ? ', bloqueado' : ''}`}
                    className={`relative flex h-11 w-full flex-col items-center justify-center rounded-xl text-sm font-bold ${d === dia ? 'bg-laranja text-white' : n ? 'bg-amarelo' : 'bg-card'} ${d === hoje ? 'ring-2 ring-tinta' : ''}`}>
                    {Number(d.slice(8))}
                    {(n > 0 || bloq) && <span aria-hidden className="text-[10px] leading-none">{bloq ? '⛔' : ''}{n > 0 ? '●'.repeat(Math.min(n, 3)) : ''}</span>}
                  </button>
                </td>
              )
            })}</tr>
          ))}
        </tbody>
      </table>

      <h2 className="mb-2 mt-5 text-xl font-extrabold">{dateBR(dia)}</h2>
      {doDia.length === 0 && bloqueiosDia.length === 0 && <p className="rounded-festa bg-card p-4">Dia livre.</p>}
      <ul className="space-y-2">
        {doDia.map((b) => (
          <li key={b.id}><Link to={href(`/admin/pedidos/${b.id}`)} className="flex min-h-[44px] items-center justify-between gap-2 rounded-festa bg-card p-4">
            <span><b>{b.event_time.slice(0, 5)}</b> · {b.customers.name}</span><Selo s={b.status} />
          </Link></li>
        ))}
        {bloqueiosDia.map((x) => (
          <li key={x.id} className="flex items-center justify-between gap-2 rounded-festa bg-card p-4">
            <span>⛔ {x.item_id ? itens.find((i) => i.id === x.item_id)?.name : 'Data inteira'}{x.reason ? ` — ${x.reason}` : ''}</span>
            <button className="min-h-[44px] font-bold underline" onClick={() => removeBlocked(x.id).then(r.recarregar)}>Liberar</button>
          </li>
        ))}
      </ul>

      <section className="mt-5 space-y-2 rounded-festa bg-card p-4">
        <h3 className="text-lg font-extrabold">Bloquear {dateBR(dia)}</h3>
        <label htmlFor="bl-item" className="block font-bold">O quê?</label>
        <select id="bl-item" className="campo" value={itemId} onChange={(e) => setItemId(e.target.value)}>
          <option value="">Data inteira</option>
          {itens.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
        </select>
        <label htmlFor="bl-motivo" className="block font-bold">Motivo (opcional)</label>
        <input id="bl-motivo" className="campo" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
        {erro && <p role="alert" className="font-bold" style={{ color: '#B3261E' }}>{erro}</p>}
        <button className="btn w-full" onClick={bloquear}>Bloquear</button>
      </section>
    </>
  )
}
