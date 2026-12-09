import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ComCatalogo, Vazio } from '@/components/Estados'
import { ItemCard } from './ItemCard'
import type { Catalog } from '@/types'

const ORDENS = { padrao: 'Em destaque', menor: 'Menor preço', maior: 'Maior preço', nome: 'Nome (A–Z)' } as const
type Ordem = keyof typeof ORDENS

function Lista({ c }: { c: Catalog }) {
  const [params, setParams] = useSearchParams()
  const cat = params.get('cat') ?? ''
  const [busca, setBusca] = useState('')
  const [ordem, setOrdem] = useState<Ordem>('padrao')

  const itens = useMemo(() => {
    const q = busca.trim().toLowerCase()
    const lista = c.items.filter((i) =>
      (!cat || c.categories.find((x) => x.id === i.category_id)?.slug === cat) &&
      (!q || `${i.name} ${i.short_description}`.toLowerCase().includes(q)))
    if (ordem === 'menor') lista.sort((a, b) => a.price - b.price)
    if (ordem === 'maior') lista.sort((a, b) => b.price - a.price)
    if (ordem === 'nome') lista.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
    return lista
  }, [c, cat, busca, ordem])

  const [aberto, setAberto] = useState(false)
  const caixa = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!aberto) return
    const fora = (e: MouseEvent) => { if (!caixa.current?.contains(e.target as Node)) setAberto(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setAberto(false) }
    document.addEventListener('mousedown', fora)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', fora); document.removeEventListener('keydown', esc) }
  }, [aberto])
  const atual = c.categories.find((x) => x.slug === cat)?.name ?? 'Tudo'
  const opcao = (ativo: boolean) => `flex min-h-[48px] w-full items-center px-4 text-left font-bold ${ativo ? 'bg-laranja text-white' : 'hover:bg-creme'}`
  const escolher = (slug?: string) => { setParams(slug ? { cat: slug } : {}); setAberto(false) }
  return (
    <main className="mx-auto max-w-5xl px-5 py-8">
      <h1 className="text-3xl font-extrabold">Catálogo</h1>
      <div ref={caixa} className="relative mt-4">
        <button type="button" aria-expanded={aberto} aria-controls="menu-categorias" onClick={() => setAberto((v) => !v)}
          className="flex min-h-[48px] w-full items-center gap-3 rounded-2xl border-2 border-tinta/20 bg-white px-4 font-bold sm:w-auto sm:min-w-[260px]">
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
          <span className="flex-1 text-left">Categorias: <span className="text-laranja">{atual}</span></span>
        </button>
        {aberto && (
          <div id="menu-categorias" role="menu" className="absolute left-0 right-0 z-20 mt-2 overflow-hidden rounded-2xl border-2 border-tinta/20 bg-white shadow-lg sm:right-auto sm:min-w-[260px]">
            <button role="menuitem" className={opcao(!cat)} onClick={() => escolher()}>Tudo</button>
            {c.categories.map((x) => (
              <button key={x.id} role="menuitem" className={opcao(cat === x.slug)} onClick={() => escolher(x.slug)}>{x.name}</button>
            ))}
          </div>
        )}
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="block font-bold">Buscar
          <input className="campo" type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Ex.: plataforma, bolo…" />
        </label>
        <label className="block font-bold">Ordenar por
          <select className="campo" value={ordem} onChange={(e) => setOrdem(e.target.value as Ordem)}>
            {Object.entries(ORDENS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
      </div>
      <div className="mt-6">
        {itens.length === 0 ? <Vazio>Nada encontrado. Tente outra busca ou categoria.</Vazio> : (
          <ul className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-3">
            {itens.map((i, n) => <li key={i.id}><ItemCard item={i} i={n} /></li>)}
          </ul>
        )}
      </div>
    </main>
  )
}
export const Catalogo = () => <ComCatalogo>{(c) => <Lista c={c} />}</ComCatalogo>
