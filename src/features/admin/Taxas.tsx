import { useState, type FormEvent } from 'react'
import { Trash2 } from 'lucide-react'
import { brl } from '@/lib/format'
import { adminFriendly, deleteZone, listZones, saveZone, type ZonaAdmin } from './adminApi'
import { Carregando, Falha, Titulo } from './ui'
import { useAsync } from './useAsync'

export function Taxas() {
  const r = useAsync(listZones)
  const [editId, setEditId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [city, setCity] = useState('Angra dos Reis')
  const [fee, setFee] = useState('')
  const [msg, setMsg] = useState('')
  const [ocupado, setOcupado] = useState(false)

  if (r.status === 'loading') return <><Titulo>Taxas de entrega</Titulo><Carregando /></>
  if (r.status === 'error') return <Falha onRetry={r.recarregar} />

  const limpar = () => {
    setEditId(null)
    setName('')
    setCity('Angra dos Reis')
    setFee('')
  }

  const editar = (z: ZonaAdmin) => {
    setEditId(z.id)
    setName(z.name)
    setCity(z.city)
    setFee(String(z.fee).replace('.', ','))
    setMsg('')
  }

  const gravar = async (e: FormEvent) => {
    e.preventDefault()
    if (name.trim().length < 2) return setMsg('Informe o nome do bairro ou local.')
    const taxa = Number(fee.replace(',', '.'))
    if (Number.isNaN(taxa) || taxa < 0) return setMsg('Informe um valor válido (0 para grátis).')
    setOcupado(true); setMsg('')
    try {
      await saveZone({ ...(editId ? { id: editId } : {}), name: name.trim(), city: city.trim() || 'Angra dos Reis', fee: taxa, active: true })
      limpar()
      setMsg('Salvo!')
      r.recarregar()
    } catch (err) {
      setMsg(adminFriendly(err))
    } finally {
      setOcupado(false)
    }
  }

  const alternar = async (z: ZonaAdmin) => {
    try { await saveZone({ id: z.id, active: !z.active }); r.recarregar() } catch (err) { setMsg(adminFriendly(err)) }
  }

  const apagar = async (z: ZonaAdmin) => {
    if (!window.confirm(`Apagar "${z.name}"? Se já houver pedidos nesse bairro, prefira apenas desativar.`)) return
    try { await deleteZone(z.id); r.recarregar() } catch { setMsg('Não foi possível apagar (há pedidos ligados a este bairro). Desative em vez de apagar.') }
  }

  return (
    <>
      <Titulo>Taxas de entrega</Titulo>
      <p className="mb-4 text-sm text-suave">Cadastre os bairros ou locais de entrega e o valor da taxa cobrada no checkout.</p>

      <form onSubmit={gravar} className="mb-5 space-y-3 rounded-2xl border border-linha bg-card p-4">
        <h2 className="text-base font-extrabold">{editId ? 'Editar bairro / local' : 'Novo bairro / local'}</h2>
        <label className="block text-sm font-bold">
          Bairro ou localidade
          <input className="campo" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Bracuí, Centro, Japuíba" />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm font-bold">
            Cidade
            <input className="campo" value={city} onChange={(e) => setCity(e.target.value)} placeholder="Angra dos Reis" />
          </label>
          <label className="block text-sm font-bold">
            Taxa (R$)
            <input className="campo" inputMode="decimal" value={fee} onChange={(e) => setFee(e.target.value)} placeholder="Ex.: 7,00" />
          </label>
        </div>
        {msg && <p role="status" className="text-sm font-bold">{msg}</p>}
        <div className="flex gap-2">
          <button type="submit" disabled={ocupado} className="btn flex-1">
            {ocupado ? 'Salvando…' : editId ? 'Salvar alteração' : 'Adicionar bairro'}
          </button>
          {editId && (
            <button type="button" onClick={limpar} className="btn-contorno">Cancelar</button>
          )}
        </div>
      </form>

      {r.data.length === 0 ? (
        <p className="rounded-2xl border border-linha bg-card p-6 text-center text-suave">Nenhum bairro cadastrado.</p>
      ) : (
        <ul className="space-y-2">
          {r.data.map((z) => (
            <li key={z.id} className={`flex items-center justify-between gap-3 rounded-2xl border border-linha bg-card p-4 ${z.active ? '' : 'opacity-60'}`}>
              <div className="min-w-0">
                <p className="truncate font-extrabold">{z.name}</p>
                <p className="text-xs text-suave">{z.city} · <b className="text-laranja">{z.fee > 0 ? brl(z.fee) : 'Sem taxa'}</b></p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button type="button" onClick={() => editar(z)} className="min-h-[36px] rounded-full border border-linha px-3 text-xs font-bold">
                  Editar
                </button>
                <button
                  type="button"
                  onClick={() => void alternar(z)}
                  className={`min-h-[36px] rounded-full px-3 text-xs font-bold ${z.active ? 'bg-[#2F7D4F] text-white' : 'border border-linha'}`}
                >
                  {z.active ? 'Ativo' : 'Oculto'}
                </button>
                <button type="button" aria-label={`Apagar ${z.name}`} onClick={() => void apagar(z)} className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-linha text-sm">
                  <Trash2 size={16} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
