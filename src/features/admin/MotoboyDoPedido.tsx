import { useState } from 'react'
import { brl } from '@/lib/format'
import { adminFriendly, listCouriers, patchBooking, type AdminBooking } from './adminApi'
import { useAsync } from './useAsync'

/** No detalhe do pedido: quem levou e quanto ele recebe. Dá para trocar enquanto não foi pago. */
export function MotoboyDoPedido({ b, onChanged }: { b: AdminBooking; onChanged: () => void }) {
  const r = useAsync(listCouriers)
  const [erro, setErro] = useState('')
  if (!b.zone_id || (b.status !== 'confirmado' && b.status !== 'realizado') || r.status !== 'ok') return null
  const trocar = async (id: string) => {
    setErro('')
    try { await patchBooking(b.id, { courier_id: id || null }); onChanged() } catch (e) { setErro(adminFriendly(e)) }
  }
  const opcoes = r.data.filter((m) => m.active || m.id === b.courier_id)
  return (
    <section className="mt-4 rounded-2xl border border-linha bg-card p-4">
      <label className="block text-lg font-extrabold">Motoboy
        <select className="campo" value={b.courier_id ?? ''} disabled={!!b.courier_paid_at} onChange={(e) => void trocar(e.target.value)}>
          <option value="">Sem motoboy</option>
          {opcoes.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
      </label>
      {b.courier_id && <p className="mt-1 text-sm">Taxa dele: <b>{brl(b.courier_fee ?? 0)}</b>{b.courier_paid_at && ' · paga ✔'}</p>}
      {erro && <p role="alert" className="font-bold" style={{ color: '#B3261E' }}>{erro}</p>}
    </section>
  )
}
