import { useState, type FormEvent } from 'react'
import { brl, dateBR } from '@/lib/format'
import { lerCupom, type CupomForm } from '@/lib/promocao'
import { adminFriendly, deleteCoupon, listBookings, listCoupons, saveCoupon, type Coupon } from './adminApi'
import { Carregando, Falha, Titulo } from './ui'
import { useAsync } from './useAsync'

const VAZIO: CupomForm = { code: '', kind: 'percent', value: '', min_order: '', valid_until: '', max_uses: '', once_per_customer: false }
const numero = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })

export function Cupons() {
  const r = useAsync(async () => ({ cupons: await listCoupons(), pedidos: await listBookings() }))
  const [form, setForm] = useState<CupomForm>(VAZIO)
  const [editId, setEditId] = useState<string | undefined>()
  const [msg, setMsg] = useState('')
  const [ocupado, setOcupado] = useState(false)

  if (r.status === 'loading') return <><Titulo>Cupons</Titulo><Carregando /></>
  if (r.status === 'error') return <Falha onRetry={r.recarregar} />

  const usos = (id: string) => r.data.pedidos.filter((p) => p.coupon_id === id && p.status !== 'recusado' && p.status !== 'cancelado').length
  const fazer = async (acao: () => Promise<unknown>, ok: string) => {
    setOcupado(true); setMsg('')
    try { await acao(); setMsg(ok); r.recarregar(); return true } catch (e) { setMsg(adminFriendly(e)); return false } finally { setOcupado(false) }
  }
  const limpar = () => { setForm(VAZIO); setEditId(undefined) }
  const gravar = async (e: FormEvent) => {
    e.preventDefault()
    const dados = lerCupom(form)
    if (typeof dados === 'string') return setMsg(dados)
    if (await fazer(() => saveCoupon({ id: editId, ...dados }), 'Salvo!')) limpar()
  }
  const editar = (c: Coupon) => {
    setEditId(c.id); setMsg('')
    setForm({ code: c.code, kind: c.kind, value: numero(c.value), min_order: c.min_order ? numero(c.min_order) : '', valid_until: c.valid_until ?? '', max_uses: c.max_uses ? String(c.max_uses) : '', once_per_customer: c.once_per_customer })
  }
  const set = (k: keyof CupomForm, v: string | boolean) => { setForm((f) => ({ ...f, [k]: v })); setMsg('') }
  const campo = (k: 'code' | 'value' | 'min_order' | 'valid_until' | 'max_uses', rotulo: string, tipo = 'text', modo?: 'decimal' | 'numeric') => (
    <label className="block font-bold">{rotulo}
      <input className="campo" type={tipo} inputMode={modo} value={form[k]} onChange={(e) => set(k, e.target.value)} />
    </label>
  )
  const link = 'min-h-[44px] px-2 text-sm font-bold underline'

  return (
    <>
      <Titulo>Cupons</Titulo>
      <p role="status" className="mb-2 font-bold">{msg}</p>
      {r.data.cupons.length === 0 && <p className="rounded-2xl border border-linha bg-card p-4">Nenhum cupom cadastrado.</p>}
      <ul className="space-y-3">
        {r.data.cupons.map((c) => {
          const n = usos(c.id)
          return (
            <li key={c.id} aria-label={c.code} className="rounded-2xl border border-linha bg-card p-4">
              <div className="flex items-start justify-between gap-2">
                <h2 className="text-lg font-extrabold">{c.code}{!c.active && <span className="ml-2 text-xs font-bold text-suave">desligado</span>}</h2>
                <p className="text-xl font-extrabold">{c.kind === 'percent' ? `${numero(c.value)}%` : brl(c.value)}</p>
              </div>
              <p className="text-sm text-suave">
                {[c.min_order > 0 && `mínimo ${brl(c.min_order)}`, c.valid_until && `até ${dateBR(c.valid_until)}`, c.once_per_customer && '1 vez por cliente',
                  `${n}${c.max_uses ? ` de ${c.max_uses}` : ''} ${n === 1 && !c.max_uses ? 'uso' : 'usos'}`].filter(Boolean).join(' · ')}
              </p>
              <div className="mt-1 flex flex-wrap">
                <button type="button" className={link} onClick={() => editar(c)}>Editar</button>
                <button type="button" className={link} disabled={ocupado} onClick={() => void fazer(() => saveCoupon({ id: c.id, active: !c.active }), 'Salvo!')}>{c.active ? 'Desligar' : 'Ligar'}</button>
                {!r.data.pedidos.some((p) => p.coupon_id === c.id) && (
                  <button type="button" className={link} disabled={ocupado}
                    onClick={() => { if (window.confirm(`Apagar o cupom ${c.code}?`)) void fazer(() => deleteCoupon(c.id), 'Apagado.') }}>Apagar</button>
                )}
              </div>
            </li>
          )
        })}
      </ul>

      <form onSubmit={gravar} className="mt-6 space-y-3 rounded-2xl border border-linha bg-card p-4" noValidate>
        <h2 className="text-lg font-extrabold">{editId ? 'Editar cupom' : 'Novo cupom'}</h2>
        {campo('code', 'Código')}
        <label className="block font-bold">Tipo de desconto
          <select className="campo" value={form.kind} onChange={(e) => set('kind', e.target.value)}>
            <option value="percent">Porcentagem (%)</option>
            <option value="valor">Valor em reais (R$)</option>
          </select>
        </label>
        {campo('value', 'Desconto', 'text', 'decimal')}
        {campo('min_order', 'Pedido mínimo (opcional)', 'text', 'decimal')}
        {campo('valid_until', 'Vale até (opcional)', 'date')}
        {campo('max_uses', 'Limite total de usos (opcional)', 'text', 'numeric')}
        <label className="flex min-h-[44px] items-center gap-3 font-bold">
          <input type="checkbox" className="h-6 w-6" checked={form.once_per_customer} onChange={(e) => set('once_per_customer', e.target.checked)} /> 1 vez por cliente
        </label>
        <button type="submit" className="btn w-full" disabled={ocupado}>{editId ? 'Salvar' : 'Criar cupom'}</button>
        {editId && <button type="button" className="btn btn-claro w-full" onClick={limpar}>Cancelar</button>}
      </form>
    </>
  )
}
