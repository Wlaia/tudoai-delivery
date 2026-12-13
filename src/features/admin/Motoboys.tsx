import { useState, type FormEvent } from 'react'
import { brl, dateBR, todayISO } from '@/lib/format'
import { resumoMotoboys } from '@/lib/motoboy'
import { adminFriendly, deleteCourier, listBookings, listCouriers, payCourier, saveCourier, type Courier } from './adminApi'
import { Carregando, Falha, Titulo } from './ui'
import { useAsync } from './useAsync'

const VAZIO = { name: '', whatsapp: '', pix_key: '' }

export function Motoboys() {
  const r = useAsync(async () => ({ motoboys: await listCouriers(), pedidos: await listBookings() }))
  const [form, setForm] = useState<typeof VAZIO & { id?: string }>(VAZIO)
  const [msg, setMsg] = useState('')
  const [ocupado, setOcupado] = useState(false)

  if (r.status === 'loading') return <><Titulo>Motoboys</Titulo><Carregando /></>
  if (r.status === 'error') return <Falha onRetry={r.recarregar} />

  const resumos = resumoMotoboys(r.data.motoboys, r.data.pedidos, todayISO().slice(0, 7))
  const fazer = async (acao: () => Promise<unknown>, ok: string) => {
    setOcupado(true); setMsg('')
    try { await acao(); setMsg(ok); r.recarregar(); return true } catch (e) { setMsg(adminFriendly(e)); return false } finally { setOcupado(false) }
  }
  const gravar = async (e: FormEvent) => {
    e.preventDefault()
    if (form.name.trim().length < 2) return setMsg('Informe o nome do motoboy.')
    const dados = { id: form.id, name: form.name.trim(), whatsapp: form.whatsapp.trim(), pix_key: form.pix_key.trim() }
    if (await fazer(() => saveCourier(dados), 'Salvo!')) setForm(VAZIO)
  }
  const pagar = (m: Courier, ids: string[], valor: number) => {
    if (window.confirm(`Marcar ${brl(valor)} como pago para ${m.name}?`)) void fazer(() => payCourier(ids), 'Pagamento marcado.')
  }
  const campo = (k: keyof typeof VAZIO, rotulo: string, tipo = 'text') => (
    <label className="block font-bold">{rotulo}
      <input className="campo" type={tipo} value={form[k]} onChange={(e) => { setForm({ ...form, [k]: e.target.value }); setMsg('') }} />
    </label>
  )
  const link = 'min-h-[44px] px-2 text-sm font-bold underline'

  return (
    <>
      <Titulo>Motoboys</Titulo>
      <p role="status" className="mb-2 font-bold">{msg}</p>

      {resumos.length === 0 && <p className="rounded-2xl border border-linha bg-card p-4">Nenhum motoboy cadastrado.</p>}
      <ul className="space-y-3">
        {resumos.map(({ motoboy: m, abertas, aPagar, pagoNoMes, entregas }) => (
          <li key={m.id} aria-label={m.name} className="rounded-2xl border border-linha bg-card p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold">{m.name}{!m.active && <span className="ml-2 text-xs font-bold text-suave">inativo</span>}</h2>
                <p className="text-sm text-suave">{[m.whatsapp, m.pix_key && `Pix: ${m.pix_key}`].filter(Boolean).join(' · ')}</p>
              </div>
              <div className="text-right">
                <p className="text-2xl font-extrabold">{brl(aPagar)}</p>
                <p className="text-xs font-bold text-suave">a pagar · {abertas.length} {abertas.length === 1 ? 'entrega' : 'entregas'}</p>
              </div>
            </div>
            {abertas.length > 0 && (
              <>
                <ul className="mt-2 space-y-1 text-sm">
                  {abertas.map((p) => (
                    <li key={p.id} className="flex justify-between gap-2"><span>{dateBR(p.event_date)} · {p.customers.name}</span><span>{brl(p.courier_fee ?? 0)}</span></li>
                  ))}
                </ul>
                <button type="button" className="btn mt-3 w-full" disabled={ocupado} onClick={() => pagar(m, abertas.map((p) => p.id), aPagar)}>Marcar como pago</button>
              </>
            )}
            <p className="mt-2 text-sm">Pago neste mês: <b>{brl(pagoNoMes)}</b></p>
            <div className="mt-1 flex flex-wrap">
              <button type="button" className={link} onClick={() => { setForm({ id: m.id, name: m.name, whatsapp: m.whatsapp, pix_key: m.pix_key }); setMsg('') }}>Editar</button>
              <button type="button" className={link} disabled={ocupado} onClick={() => void fazer(() => saveCourier({ id: m.id, active: !m.active }), 'Salvo!')}>{m.active ? 'Desativar' : 'Reativar'}</button>
              {entregas === 0 && (
                <button type="button" className={link} disabled={ocupado}
                  onClick={() => { if (window.confirm(`Apagar ${m.name}?`)) void fazer(() => deleteCourier(m.id), 'Apagado.') }}>Apagar</button>
              )}
            </div>
          </li>
        ))}
      </ul>

      <form onSubmit={gravar} className="mt-6 space-y-3 rounded-2xl border border-linha bg-card p-4">
        <h2 className="text-lg font-extrabold">{form.id ? 'Editar motoboy' : 'Novo motoboy'}</h2>
        {campo('name', 'Nome')}
        {campo('whatsapp', 'WhatsApp', 'tel')}
        {campo('pix_key', 'Chave Pix (opcional)')}
        <button type="submit" className="btn w-full" disabled={ocupado}>{form.id ? 'Salvar' : 'Cadastrar'}</button>
        {form.id && <button type="button" className="btn btn-claro w-full" onClick={() => setForm(VAZIO)}>Cancelar</button>}
      </form>
    </>
  )
}
