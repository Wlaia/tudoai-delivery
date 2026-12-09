import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Foto } from '@/components/Foto'
import { brl } from '@/lib/format'
import type { Item } from '@/types'
import { adminFriendly, deleteItem, listAllItems, listCategories, saveItem, uploadPhoto } from './adminApi'
import { Carregando, Falha, Titulo } from './ui'
import { useAsync } from './useAsync'

const VAZIO: Partial<Item> = { name: '', short_description: '', description: '', includes: [], price: 0, price_from: false, stock: 1, photos: [] }

function Formulario({ inicial, cats, onFim }: { inicial: Partial<Item>; cats: { id: string; name: string }[]; onFim: (salvou: boolean) => void }) {
  const [i, setI] = useState<Partial<Item> & { includesTxt?: string }>({ ...inicial, category_id: inicial.category_id ?? cats[0]?.id, includesTxt: (inicial.includes ?? []).join('\n') })
  const [msg, setMsg] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const set = <K extends keyof Item>(k: K, v: Item[K]) => setI((s) => ({ ...s, [k]: v }))

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    if (!i.name?.trim()) return setMsg('Informe o nome.')
    if (!(Number(i.price) >= 0)) return setMsg('Preço inválido.')
    setOcupado(true); setMsg('')
    try {
      const { includesTxt, ...resto } = i
      await saveItem({ ...resto, name: i.name.trim(), price: Number(i.price), stock: Number(i.stock ?? 1),
        includes: (includesTxt ?? '').split('\n').map((x) => x.trim()).filter(Boolean), is_example: false })
      onFim(true)
    } catch (err) { setMsg(adminFriendly(err)) } finally { setOcupado(false) }
  }
  const subir = async (files: FileList | null) => {
    if (!files?.length) return
    setOcupado(true); setMsg('')
    try {
      const novos: string[] = []
      for (const f of Array.from(files)) {
        if (!f.type.startsWith('image/')) { setMsg('Envie apenas imagens.'); continue }
        if (f.size > 5 * 1024 * 1024) { setMsg('Cada foto pode ter até 5 MB.'); continue }
        novos.push(await uploadPhoto(f))
      }
      set('photos', [...(i.photos ?? []), ...novos])
    } catch { setMsg('Não foi possível enviar a foto.') } finally { setOcupado(false) }
  }
  return (
    <form onSubmit={enviar} className="space-y-3">
      <div><label htmlFor="f-nome" className="block font-bold">Nome</label><input id="f-nome" className="campo" value={i.name ?? ''} onChange={(e) => set('name', e.target.value)} /></div>
      <div><label htmlFor="f-cat" className="block font-bold">Categoria</label>
        <select id="f-cat" className="campo" value={i.category_id} onChange={(e) => set('category_id', e.target.value)}>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
      <div><label htmlFor="f-curta" className="block font-bold">Descrição curta</label><input id="f-curta" className="campo" value={i.short_description ?? ''} onChange={(e) => set('short_description', e.target.value)} /></div>
      <div><label htmlFor="f-desc" className="block font-bold">Descrição</label><textarea id="f-desc" rows={3} className="campo" value={i.description ?? ''} onChange={(e) => set('description', e.target.value)} /></div>
      <div><label htmlFor="f-inc" className="block font-bold">O que está incluso (um por linha)</label><textarea id="f-inc" rows={3} className="campo" value={i.includesTxt} onChange={(e) => setI((s) => ({ ...s, includesTxt: e.target.value }))} /></div>
      <div className="grid grid-cols-2 gap-3">
        <div><label htmlFor="f-preco" className="block font-bold">Preço (R$)</label><input id="f-preco" type="number" step="0.01" min="0" inputMode="decimal" className="campo" value={i.price ?? 0} onChange={(e) => set('price', e.target.value as unknown as number)} /></div>
        <div><label htmlFor="f-estoque" className="block font-bold">Estoque (por dia)</label><input id="f-estoque" type="number" min="0" inputMode="numeric" className="campo" value={i.stock ?? 1} onChange={(e) => set('stock', e.target.value as unknown as number)} /></div>
      </div>
      <label className="flex min-h-[44px] items-center gap-3 font-bold"><input type="checkbox" className="h-6 w-6" checked={!!i.price_from} onChange={(e) => set('price_from', e.target.checked)} /> Mostrar "a partir de"</label>
      <label className="flex min-h-[44px] items-center gap-3 font-bold"><input type="checkbox" className="h-6 w-6" checked={i.active !== false} onChange={(e) => set('active', e.target.checked)} /> Ativo no site</label>
      <div><label htmlFor="f-ordem" className="block font-bold">Ordem de exibição</label><input id="f-ordem" type="number" inputMode="numeric" className="campo" value={i.sort_order ?? 0} onChange={(e) => set('sort_order', Number(e.target.value))} /></div>

      <div>
        <p className="font-bold">Fotos</p>
        <ul className="mt-2 flex flex-wrap gap-2">
          {(i.photos ?? []).map((p, n) => (
            <li key={p} className="relative">
              <Foto path={p} alt={`Foto ${n + 1}`} className="h-20 w-20 rounded-xl" />
              <button type="button" aria-label={`Remover foto ${n + 1}`} className="absolute -right-2 -top-2 h-8 w-8 rounded-full bg-tinta font-bold text-creme" onClick={() => set('photos', (i.photos ?? []).filter((x) => x !== p))}>×</button>
            </li>
          ))}
        </ul>
        <label htmlFor="f-foto" className="btn btn-claro mt-2 cursor-pointer">Enviar fotos</label>
        <input id="f-foto" type="file" accept="image/*" multiple className="sr-only" onChange={(e) => subir(e.target.files)} />
      </div>
      {msg && <p role="alert" className="font-bold" style={{ color: '#B3261E' }}>{msg}</p>}
      <button className="btn w-full disabled:opacity-60" disabled={ocupado}>{ocupado ? 'Aguarde…' : 'Salvar'}</button>
      <button type="button" className="btn btn-claro w-full" onClick={() => onFim(false)}>Cancelar</button>
    </form>
  )
}

export function CatalogoAdmin() {
  const r = useAsync(async () => ({ itens: await listAllItems(), cats: await listCategories() }))
  const [edit, setEdit] = useState<Partial<Item> | null>(null)
  if (r.status === 'loading') return <><Titulo>Catálogo</Titulo><Carregando /></>
  if (r.status === 'error') return <Falha onRetry={r.recarregar} />
  const { itens, cats } = r.data

  if (edit) return <><Titulo>{edit.id ? 'Editar item' : 'Novo item'}</Titulo>
    <Formulario inicial={edit} cats={cats} onFim={(ok) => { setEdit(null); if (ok) r.recarregar() }} /></>

  const alternar = async (i: Item) => { await saveItem({ id: i.id, active: !i.active }); r.recarregar() }
  const apagar = async (i: Item) => {
    if (!window.confirm(`Apagar "${i.name}"? Se já foi usado em pedidos, desative em vez de apagar.`)) return
    try { await deleteItem(i.id); r.recarregar() } catch { window.alert('Este item já está em pedidos. Desative-o em vez de apagar.') }
  }
  return (
    <>
      <Titulo>Catálogo</Titulo>
      <button className="btn mb-3 w-full" onClick={() => setEdit(VAZIO)}>+ Novo item</button>
      <Link to="/admin/categorias" className="btn btn-claro mb-4 flex w-full items-center justify-center">🏷️ Categorias ({cats.length})</Link>
      <ul className="space-y-3">
        {itens.map((i) => (
          <li key={i.id} className={`flex gap-3 rounded-festa bg-white p-3 ${i.active ? '' : 'opacity-60'}`}>
            <Foto path={i.photos[0]} alt="" className="h-20 w-20 shrink-0 rounded-xl" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-extrabold">{i.name}</p>
              <p className="text-sm">{brl(i.price)} · estoque {i.stock} · {i.active ? 'ativo' : 'inativo'}</p>
              <div className="mt-1 flex flex-wrap gap-x-4">
                <button className="min-h-[44px] font-bold underline" onClick={() => setEdit(i)}>Editar</button>
                <button className="min-h-[44px] font-bold underline" onClick={() => alternar(i)}>{i.active ? 'Desativar' : 'Ativar'}</button>
                <button className="min-h-[44px] font-bold underline" onClick={() => apagar(i)}>Apagar</button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}
