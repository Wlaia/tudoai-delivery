import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { addDays, addMonths, DIAS_SEMANA, MESES, monthMatrix, weekDays } from '@/lib/calendar'
import { comEscolhas, brl, dateBR, todayISO } from '@/lib/format'
import type { BookingStatus } from '@/types'
import type { AdminBooking } from './adminApi'
import { COR_STATUS, ROTULO, Selo } from './ui'

const ATIVOS: BookingStatus[] = ['pendente', 'aguardando_sinal', 'confirmado']
const PONTO: Record<string, string> = { pendente: 'bg-amarelo', aguardando_sinal: 'bg-coral', confirmado: 'bg-[#2F7D4F]' }
type Modo = 'mes' | 'semana' | 'dia'
const MODOS: { k: Modo; t: string }[] = [{ k: 'mes', t: 'Mês' }, { k: 'semana', t: 'Semana' }, { k: 'dia', t: 'Dia' }]

const Cartao = ({ b }: { b: AdminBooking }) => (
  <Link to={`/admin/pedidos/${b.id}`} className="block min-h-[44px] rounded-2xl bg-white p-3 shadow-sm">
    <span className="flex items-center justify-between gap-2">
      <span className="font-extrabold">{b.event_time.slice(0, 5)} · {b.customers.name}</span>
      <Selo s={b.status} />
    </span>
    <span className="mt-1 block text-sm">{b.booking_items.map((i) => `${i.qty}× ${comEscolhas(i)}`).join(', ')}</span>
    <span className="mt-1 block text-sm font-bold">{brl(b.total)}</span>
  </Link>
)

export function CalendarioPedidos({ bookings }: { bookings: AdminBooking[] }) {
  const hoje = todayISO()
  const [modo, setModo] = useState<Modo>('mes')
  const [ref, setRef] = useState(hoje) // dia em foco (define o mês/semana/dia exibidos)
  const [mostrar, setMostrar] = useState<Record<string, boolean>>({ pendente: true, aguardando_sinal: true, confirmado: true })

  const porDia = useMemo(() => {
    const m: Record<string, AdminBooking[]> = {}
    for (const b of bookings) if (ATIVOS.includes(b.status) && mostrar[b.status]) (m[b.event_date] ??= []).push(b)
    for (const k of Object.keys(m)) m[k].sort((a, b) => a.event_time.localeCompare(b.event_time))
    return m
  }, [bookings, mostrar])

  const ano = Number(ref.slice(0, 4)), mes = Number(ref.slice(5, 7)) - 1
  const passo = (d: number) => setRef(modo === 'mes' ? addMonths(ref, d) : addDays(ref, d * (modo === 'semana' ? 7 : 1)))
  const semana = weekDays(ref)
  const titulo = modo === 'mes' ? `${MESES[mes]} ${ano}`
    : modo === 'semana' ? `${dateBR(semana[0]).slice(0, 5)} a ${dateBR(semana[6]).slice(0, 5)}`
    : `${DIAS_SEMANA[new Date(ano, mes, Number(ref.slice(8))).getDay()]}, ${dateBR(ref)}`
  const contagem = (s: BookingStatus) => bookings.filter((b) => b.status === s).length

  return (
    <section aria-label="Calendário de pedidos">
      <div role="group" aria-label="Status exibidos" className="mb-3 flex flex-wrap gap-2">
        {ATIVOS.map((s) => (
          <button key={s} aria-pressed={mostrar[s]} onClick={() => setMostrar({ ...mostrar, [s]: !mostrar[s] })}
            className={`min-h-[44px] rounded-full border-2 px-3 text-sm font-bold ${mostrar[s] ? `${COR_STATUS[s]} border-tinta/40` : 'border-tinta/20 bg-white text-tinta/60 line-through'}`}>
            {ROTULO[s]} ({contagem(s)})
          </button>
        ))}
      </div>

      <div role="tablist" aria-label="Modo do calendário" className="mb-3 grid grid-cols-3 gap-2">
        {MODOS.map((m) => (
          <button key={m.k} role="tab" aria-selected={modo === m.k} onClick={() => setModo(m.k)}
            className={`min-h-[44px] rounded-full border-2 font-bold ${modo === m.k ? 'border-laranja bg-laranja text-white' : 'border-tinta/20 bg-white'}`}>{m.t}</button>
        ))}
      </div>

      <div className="mb-2 flex items-center justify-between gap-2">
        <button className="h-11 w-11 rounded-full bg-white text-xl font-bold" aria-label="Anterior" onClick={() => passo(-1)}>‹</button>
        <div className="text-center">
          <h2 className="text-lg font-extrabold" aria-live="polite">{titulo}</h2>
          {ref !== hoje && <button className="min-h-[44px] text-sm font-bold text-laranja underline" onClick={() => setRef(hoje)}>Ir para hoje</button>}
        </div>
        <button className="h-11 w-11 rounded-full bg-white text-xl font-bold" aria-label="Próximo" onClick={() => passo(1)}>›</button>
      </div>

      {modo === 'mes' && (
        <>
          <table className="w-full table-fixed border-separate border-spacing-1 text-center" aria-label={`Calendário de ${MESES[mes]} ${ano}`}>
            <thead><tr>{DIAS_SEMANA.map((d) => <th key={d} scope="col" className="text-xs">{d}</th>)}</tr></thead>
            <tbody>
              {monthMatrix(ano, mes).map((sem, i) => (
                <tr key={i}>{sem.map((d, j) => {
                  if (!d) return <td key={j} />
                  const lista = porDia[d] ?? []
                  const foco = d === ref
                  return (
                    <td key={j}>
                      <button onClick={() => setRef(d)} aria-pressed={foco}
                        aria-label={`${dateBR(d)}${lista.length ? `: ${lista.map((b) => ROTULO[b.status]).join(', ')}` : ''}`}
                        className={`flex h-14 w-full flex-col items-center justify-start gap-0.5 rounded-xl pt-1 text-sm font-bold ${foco ? 'bg-laranja text-white' : 'bg-white'} ${d === hoje ? 'ring-2 ring-tinta' : ''}`}>
                        {Number(d.slice(8))}
                        <span aria-hidden className="flex flex-wrap justify-center gap-0.5 px-0.5">
                          {lista.slice(0, 4).map((b) => <span key={b.id} className={`h-2.5 w-2.5 rounded-full border border-tinta/40 ${PONTO[b.status]}`} />)}
                        </span>
                      </button>
                    </td>
                  )
                })}</tr>
              ))}
            </tbody>
          </table>
          <h3 className="mb-2 mt-4 text-lg font-extrabold">{dateBR(ref)}</h3>
          <Dia lista={porDia[ref] ?? []} />
        </>
      )}

      {modo === 'semana' && (
        <ul className="space-y-2">
          {semana.map((d) => {
            const lista = porDia[d] ?? []
            return (
              <li key={d} className={`rounded-2xl p-2 ${d === hoje ? 'bg-amarelo/30 ring-2 ring-tinta' : 'bg-white/60'}`}>
                <button className="flex min-h-[44px] w-full items-center justify-between font-extrabold" onClick={() => { setRef(d); setModo('dia') }}>
                  <span>{DIAS_SEMANA[new Date(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8))).getDay()]}, {dateBR(d).slice(0, 5)}</span>
                  <span className="text-sm font-semibold text-tinta/70">{lista.length ? `${lista.length} evento(s)` : 'livre'}</span>
                </button>
                {lista.length > 0 && <div className="mt-1 space-y-2">{lista.map((b) => <Cartao key={b.id} b={b} />)}</div>}
              </li>
            )
          })}
        </ul>
      )}

      {modo === 'dia' && <Dia lista={porDia[ref] ?? []} />}
    </section>
  )
}

function Dia({ lista }: { lista: AdminBooking[] }) {
  return lista.length === 0
    ? <p className="rounded-festa bg-white p-4">Nada marcado neste dia.</p>
    : <ul className="space-y-2">{lista.map((b) => <li key={b.id}><Cartao b={b} /></li>)}</ul>
}
