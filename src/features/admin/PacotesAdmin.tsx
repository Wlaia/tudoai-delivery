import { useState, type FormEvent } from 'react'
import { Star, Trash2 } from 'lucide-react'
import { Foto } from '@/components/Foto'
import { brl } from '@/lib/format'
import { parsePreco } from '@/lib/opcoes'
import { validarPacote } from '@/lib/pacote'
import type { Item, Pkg, PrintSector } from '@/types'
import { adminFriendly, deletePackage, listAllItems, listAllPackages, listPrintSectors, savePackage, setPackageActive, uploadPhoto } from './adminApi'
import { Carregando, Falha, Titulo } from './ui'
import { useAsync } from './useAsync'

const VAZIO: Partial<Pkg> = { name: '', description: '', price: 0, photo: null, featured: false, items: [] }

function Formulario({ inicial, itens, setores, onFim }: { inicial: Partial<Pkg>; itens: Item[]; setores: PrintSector[]; onFim: (salvou: boolean) => void }) {
  const [p, setP] = useState(inicial)
  const [precoTxt, setPrecoTxt] = useState(() => (inicial.price ? Number(inicial.price).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : ''))
  const [msg, setMsg] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const escolhidos = p.items ?? []
  const set = (patch: Partial<Pkg>) => setP((s) => ({ ...s, ...patch }))
  const nome = (id: string) => itens.find((i) => i.id === id)?.name ?? 'Item'

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    const erro = validarPacote({ name: p.name ?? '', precoTxt, items: escolhidos })
    if (erro) return setMsg(erro)
    setOcupado(true); setMsg('')
    try {
      await savePackage({ id: p.id, name: p.name!.trim(), description: (p.description ?? '').trim(), price: parsePreco(precoTxt)!, photo: p.photo ?? null,
        sector_id: p.sector_id ?? null, featured: !!p.featured, active: p.active !== false, sort_order: p.sort_order ?? 0, is_example: false }, escolhidos)
      onFim(true)
    } catch (err) { setMsg(adminFriendly(err)) } finally { setOcupado(false) }
  }
  const subir = async (f?: File) => {
    if (!f) return
    if (!f.type.startsWith('image/')) return setMsg('Envie apenas imagens.')
    if (f.size > 5 * 1024 * 1024) return setMsg('A foto pode ter até 5 MB.')
    setOcupado(true); setMsg('')
    try { set({ photo: await uploadPhoto(f) }) } catch { setMsg('Não foi possível enviar a foto.') } finally { setOcupado(false) }
  }

  return (
    <form onSubmit={enviar} className="space-y-3">
      <div><label htmlFor="p-nome" className="block font-bold">Nome</label><input id="p-nome" className="campo" value={p.name ?? ''} onChange={(e) => set({ name: e.target.value })} /></div>
      <div><label htmlFor="p-desc" className="block font-bold">Descrição</label><textarea id="p-desc" rows={3} className="campo" value={p.description ?? ''} onChange={(e) => set({ description: e.target.value })} /></div>
      <div><label htmlFor="p-preco" className="block font-bold">Preço do pacote (R$)</label><input id="p-preco" inputMode="decimal" placeholder="0,00" className="campo" value={precoTxt} onChange={(e) => setPrecoTxt(e.target.value)} /></div>
      {setores.length > 0 && (
        <div><label htmlFor="p-setor" className="block font-bold">Setor de preparo / impressão</label>
          <select id="p-setor" className="campo" value={p.sector_id ?? ''} onChange={(e) => set({ sector_id: e.target.value || null })}>
            <option value="">Padrão / Caixa</option>
            {setores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select></div>
      )}

      <div>
        <label htmlFor="p-item" className="block font-bold">Itens do pacote</label>
        <select id="p-item" className="campo" value="" onChange={(e) => e.target.value && set({ items: [...escolhidos, { item_id: e.target.value, qty: 1 }] })}>
          <option value="">Adicionar item…</option>
          {itens.filter((i) => i.active && !escolhidos.some((x) => x.item_id === i.id)).map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
        </select>
        <ul className="mt-2 space-y-1.5">
          {escolhidos.map((x) => (
            <li key={x.item_id} className="flex items-center gap-2 rounded-2xl bg-card p-2">
              <span className="min-w-0 flex-1 text-sm font-bold">{nome(x.item_id)}</span>
              <input type="number" min="1" inputMode="numeric" aria-label={`Quantidade de ${nome(x.item_id)}`} className="campo !mt-0 !w-20 shrink-0" value={x.qty || ''}
                onChange={(e) => set({ items: escolhidos.map((y) => (y.item_id === x.item_id ? { ...y, qty: Number(e.target.value) } : y)) })} />
              <button type="button" aria-label={`Tirar ${nome(x.item_id)}`} className="h-11 w-11 shrink-0 rounded-full border-2 border-linha font-bold" onClick={() => set({ items: escolhidos.filter((y) => y.item_id !== x.item_id) })}>×</button>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <p className="font-bold">Foto</p>
        {p.photo && <div className="mt-2 flex items-center gap-2"><Foto path={p.photo} alt="Foto do pacote" className="h-20 w-32 rounded-xl" />
          <button type="button" className="min-h-[44px] font-bold underline" onClick={() => set({ photo: null })}>Tirar foto</button></div>}
        <label htmlFor="p-foto" className="btn btn-claro mt-2 cursor-pointer">{p.photo ? 'Trocar foto' : 'Enviar foto'}</label>
        <input id="p-foto" type="file" accept="image/*" className="sr-only" onChange={(e) => void subir(e.target.files?.[0])} />
      </div>

      <label className="flex min-h-[44px] items-center gap-3 font-bold"><input type="checkbox" className="h-6 w-6" checked={p.active !== false} onChange={(e) => set({ active: e.target.checked })} /> Ativo no site</label>
      <label className="flex min-h-[44px] items-center gap-3 font-bold"><input type="checkbox" className="h-6 w-6" checked={!!p.featured} onChange={(e) => set({ featured: e.target.checked })} /> Destacar na página inicial</label>
      <div><label htmlFor="p-ordem" className="block font-bold">Ordem de exibição</label><input id="p-ordem" type="number" inputMode="numeric" className="campo" value={p.sort_order ?? 0} onChange={(e) => set({ sort_order: Number(e.target.value) })} /></div>

      {msg && <p role="alert" className="font-bold" style={{ color: '#B3261E' }}>{msg}</p>}
      <button className="btn w-full disabled:opacity-60" disabled={ocupado}>{ocupado ? 'Aguarde…' : 'Salvar'}</button>
      <button type="button" className="btn btn-claro w-full" onClick={() => onFim(false)}>Cancelar</button>
    </form>
  )
}

export function PacotesAdmin() {
  const r = useAsync(async () => ({ pacotes: await listAllPackages(), itens: await listAllItems(), setores: await listPrintSectors().catch(() => []) }))
  const [edit, setEdit] = useState<Partial<Pkg> | null>(null)
  if (r.status === 'loading') return <><Titulo>Pacotes</Titulo><Carregando /></>
  if (r.status === 'error') return <Falha onRetry={r.recarregar} />
  const { pacotes, itens, setores } = r.data

  if (edit) return <><Titulo>{edit.id ? 'Editar pacote' : 'Novo pacote'}</Titulo>
    <Formulario inicial={edit} itens={itens} setores={setores} onFim={(ok) => { setEdit(null); if (ok) r.recarregar() }} /></>

  const alternar = async (p: Pkg) => { await setPackageActive(p.id, !p.active); r.recarregar() }
  const apagar = async (p: Pkg) => {
    if (!window.confirm(`Apagar o pacote "${p.name}"?`)) return
    try { await deletePackage(p.id); r.recarregar() } catch { window.alert('Este pacote já está em pedidos. Desative-o em vez de apagar.') }
  }

  return (
    <>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h1 className="text-2xl font-extrabold">Pacotes</h1>
        <button className="min-h-[40px] rounded-full bg-laranja px-4 text-sm font-bold text-white" onClick={() => setEdit(VAZIO)}>+ Novo</button>
      </div>
      <p className="mb-3 text-sm">Pacote é um conjunto de itens com um preço só. Sem pacotes ativos, a seção some da página inicial.</p>
      {pacotes.length === 0 ? <p className="rounded-2xl bg-card p-6 text-center">Nenhum pacote ainda.</p> : (
        <ul className="space-y-1.5">
          {pacotes.map((p) => (
            <li key={p.id} className="flex items-center gap-2 rounded-2xl bg-card p-2">
              <button onClick={() => setEdit(p)} aria-label={`Editar ${p.name}`} className={`flex min-w-0 flex-1 items-center gap-2 text-left ${p.active ? '' : 'opacity-60'}`}>
                <Foto path={p.photo} alt="" className="h-12 w-12 shrink-0 rounded-lg" />
                <span className="min-w-0">
                  <span className="flex items-center gap-1 truncate text-sm font-extrabold">{p.featured && <Star size={14} className="shrink-0 fill-amarelo text-amarelo" aria-label="Em destaque" />}{p.name}</span>
                  <span className="block truncate text-xs">{brl(p.price)} · {p.items.length} {p.items.length === 1 ? 'item' : 'itens'}</span>
                </span>
              </button>
              <button aria-label={`${p.active ? 'Desativar' : 'Ativar'} ${p.name}`} aria-pressed={p.active} onClick={() => alternar(p)}
                className={`min-h-[36px] rounded-full px-3 text-xs font-bold ${p.active ? 'bg-[#2F7D4F] text-white' : 'border-2 border-linha bg-card'}`}>{p.active ? 'Ativo' : 'Inativo'}</button>
              <button aria-label={`Apagar ${p.name}`} onClick={() => apagar(p)} className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-linha bg-card"><Trash2 size={16} /></button>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
