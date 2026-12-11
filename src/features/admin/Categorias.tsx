import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '@/features/store/StoreContext'
import { Foto } from '@/components/Foto'
import { mover, slugLivre } from '@/lib/categorias'
import { adminFriendly, apagarCategoria, atualizarCategoria, criarCategoria, listCategoriasAdmin, ordenarCategorias, uploadPhoto, type CategoriaAdmin } from './adminApi'
import { Carregando, Falha, Titulo } from './ui'
import { useAsync } from './useAsync'

export function Categorias() {
  const { href } = useStore()
  const r = useAsync(listCategoriasAdmin)
  const [novo, setNovo] = useState('')
  const [editando, setEditando] = useState<{ id: string; nome: string } | null>(null)
  const [msg, setMsg] = useState('')
  const [ocupado, setOcupado] = useState(false)

  if (r.status === 'loading') return <><Titulo>Categorias</Titulo><Carregando /></>
  if (r.status === 'error') return <Falha onRetry={r.recarregar} />
  const cats = r.data

  const executar = async (fn: () => Promise<unknown>) => {
    setMsg(''); setOcupado(true)
    try { await fn(); r.recarregar() } catch (e) { setMsg(adminFriendly(e)) } finally { setOcupado(false) }
  }

  const criar = (e: FormEvent) => {
    e.preventDefault()
    const nome = novo.trim()
    if (nome.length < 2) return setMsg('Informe o nome da categoria.')
    if (cats.some((c) => c.name.toLowerCase() === nome.toLowerCase())) return setMsg('Já existe uma categoria com esse nome.')
    void executar(async () => {
      await criarCategoria(nome, slugLivre(nome, cats.map((c) => c.slug)), (Math.max(0, ...cats.map((c) => c.sort_order)) || cats.length * 10) + 10)
      setNovo('')
    })
  }
  const salvarNome = (c: CategoriaAdmin) => {
    const nome = (editando?.nome ?? '').trim()
    if (nome.length < 2) return setMsg('Informe o nome da categoria.')
    if (cats.some((x) => x.id !== c.id && x.name.toLowerCase() === nome.toLowerCase())) return setMsg('Já existe uma categoria com esse nome.')
    void executar(async () => { await atualizarCategoria(c.id, { name: nome }); setEditando(null) })
  }
  const enviarCapa = (c: CategoriaAdmin, input: HTMLInputElement) => {
    const f = input.files?.[0]
    input.value = '' // permite escolher o mesmo arquivo de novo depois de um erro
    if (!f) return
    if (!f.type.startsWith('image/')) return setMsg('Envie apenas imagens.')
    if (f.size > 5 * 1024 * 1024) return setMsg('A foto pode ter até 5 MB.')
    void executar(async () => { await atualizarCategoria(c.id, { cover: await uploadPhoto(f) }) })
  }
  const subir = (n: number, delta: number) => void executar(() => ordenarCategorias(mover(cats, n, n + delta).map((c) => c.id)))
  const apagar = (c: CategoriaAdmin) => {
    if (c.n_itens > 0) return setMsg(`"${c.name}" tem ${c.n_itens} item(ns). Mova ou apague os itens antes, ou use "Ocultar" para tirar a categoria do site.`)
    if (!window.confirm(`Apagar a categoria "${c.name}"?`)) return
    void executar(() => apagarCategoria(c.id))
  }

  return (
    <>
      <Link to={href('/admin/catalogo')} className="mb-2 inline-flex min-h-[44px] items-center font-bold underline">‹ Catálogo</Link>
      <Titulo>Categorias</Titulo>
      <p className="mb-4">As categorias aparecem no menu do catálogo, na ordem abaixo. Se ocultar uma, ela e os itens dela somem do site.</p>

      <form onSubmit={criar} className="mb-5 rounded-festa bg-card p-4">
        <label htmlFor="cat-nova" className="block font-bold">Nova categoria</label>
        <div className="mt-1 flex gap-2">
          <input id="cat-nova" className="campo" value={novo} maxLength={40} placeholder="Ex.: Salgados" onChange={(e) => setNovo(e.target.value)} />
          <button className="btn shrink-0 disabled:opacity-60" disabled={ocupado}>Adicionar</button>
        </div>
      </form>

      {msg && <p role="alert" className="mb-3 font-bold" style={{ color: '#B3261E' }}>{msg}</p>}

      {cats.length === 0 ? <p className="rounded-festa bg-card p-6 text-center">Nenhuma categoria ainda. Crie a primeira acima.</p> : (
        <ol className="space-y-3">
          {cats.map((c, n) => (
            <li key={c.id} className={`rounded-festa bg-card p-4 ${c.active ? '' : 'opacity-70'}`}>
              {editando?.id === c.id ? (
                <div className="flex gap-2">
                  <label htmlFor={`cat-${c.id}`} className="sr-only">Nome da categoria</label>
                  <input id={`cat-${c.id}`} className="campo" value={editando.nome} maxLength={40} autoFocus onChange={(e) => setEditando({ id: c.id, nome: e.target.value })} />
                  <button className="btn shrink-0" disabled={ocupado} onClick={() => salvarNome(c)}>Salvar</button>
                  <button className="btn btn-claro shrink-0" onClick={() => { setEditando(null); setMsg('') }}>Cancelar</button>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2">
                  {c.cover && <Foto path={c.cover} alt={`Capa de ${c.name}`} className="h-16 w-16 shrink-0 rounded-2xl" />}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-lg font-extrabold">{c.name}</p>
                    <p className="text-sm">{c.n_itens} {c.n_itens === 1 ? 'item' : 'itens'} · {c.active ? 'visível no site' : 'oculta do site'}</p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button aria-label={`Subir ${c.name}`} disabled={n === 0 || ocupado} onClick={() => subir(n, -1)} className="h-11 w-11 rounded-full border-2 border-linha font-bold disabled:opacity-30">↑</button>
                    <button aria-label={`Descer ${c.name}`} disabled={n === cats.length - 1 || ocupado} onClick={() => subir(n, 1)} className="h-11 w-11 rounded-full border-2 border-linha font-bold disabled:opacity-30">↓</button>
                  </div>
                </div>
              )}
              {editando?.id !== c.id && (
                <div className="mt-1 flex flex-wrap gap-x-4">
                  <button className="min-h-[44px] font-bold underline" onClick={() => { setEditando({ id: c.id, nome: c.name }); setMsg('') }}>Renomear</button>
                  <label className={`inline-flex min-h-[44px] cursor-pointer items-center font-bold underline focus-within:outline focus-within:outline-2 ${ocupado ? 'pointer-events-none opacity-50' : ''}`}>
                    {c.cover ? 'Trocar capa' : 'Adicionar capa'}
                    <input type="file" accept="image/*" className="sr-only" disabled={ocupado} aria-label={`Foto de capa de ${c.name}`} onChange={(e) => enviarCapa(c, e.target)} />
                  </label>
                  {c.cover && <button className="min-h-[44px] font-bold underline" disabled={ocupado} onClick={() => void executar(() => atualizarCategoria(c.id, { cover: null }))}>Remover capa</button>}
                  <button className="min-h-[44px] font-bold underline" disabled={ocupado} onClick={() => void executar(() => atualizarCategoria(c.id, { active: !c.active }))}>{c.active ? 'Ocultar' : 'Mostrar'}</button>
                  <button className="min-h-[44px] font-bold underline" onClick={() => apagar(c)}>Apagar</button>
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
    </>
  )
}
