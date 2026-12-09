import { dateBR, todayISO, waLink } from '@/lib/format'
import { fillTemplate, varsDoPedido } from '@/lib/messages'
import { lembretesDeHoje, MARCA, ROTULO_LEMBRETE } from '@/lib/reminders'
import { listBookings, marcarLembrete } from './adminApi'
import { Carregando, Falha, Titulo } from './ui'
import { useAsync } from './useAsync'
import { useConfig } from './useConfig'

export function Lembretes() {
  const r = useAsync(listBookings)
  const { settings, templates } = useConfig()
  if (r.status === 'loading') return <><Titulo>Lembretes de hoje</Titulo><Carregando /></>
  if (r.status === 'error') return <Falha onRetry={r.recarregar} />
  const lista = lembretesDeHoje(r.data, todayISO())
  return (
    <>
      <Titulo>Lembretes de hoje</Titulo>
      {lista.length === 0 ? <p className="rounded-festa bg-white p-6 text-center">Nada para enviar hoje. 🎉</p> : (
        <ul className="space-y-3">
          {lista.map(({ tipo, booking: b }) => {
            const msg = fillTemplate(templates[ROTULO_LEMBRETE[tipo].modelo] ?? '', varsDoPedido({
              customer: b.customers.name, date: b.event_date, total: b.total, deposit: b.deposit_amount, pix: settings.pix_key || null }))
            return (
              <li key={b.id + tipo} className="rounded-festa bg-white p-4">
                <p className="text-sm font-bold text-laranja">{ROTULO_LEMBRETE[tipo].titulo}</p>
                <p className="text-lg font-extrabold">{b.customers.name}</p>
                <p>{dateBR(b.event_date)} às {b.event_time.slice(0, 5)}</p>
                <a className="btn mt-3 w-full" href={waLink(b.customers.whatsapp, msg)}>Abrir WhatsApp</a>
                <button className="btn btn-claro mt-2 w-full" onClick={() => marcarLembrete(b, MARCA(tipo)).then(r.recarregar)}>Marcar como enviado</button>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
