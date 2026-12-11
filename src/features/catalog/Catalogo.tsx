import { useMemo, useState } from 'react'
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
      (!q || `${i.name} ${i.short_description}`.toLowerCase().includes(q)),
    )
    if (ordem === 'menor') lista.sort((a, b) => a.price - b.price)
    if (ordem === 'maior') lista.sort((a, b) => b.price - a.price)
    if (ordem === 'nome') lista.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
    return lista
  }, [c, cat, busca, ordem])

  const escolher = (slug?: string) => setParams(slug ? { cat: slug } : {})

  return (
    <main className="mx-auto max-w-5xl px-5 pb-24 pt-8">
      <h1 className="text-3xl font-black uppercase tracking-tight">Catálogo</h1>
      <p className="mt-1 text-suave">Escolha o que você quer e monte seu pedido.</p>
      <div className="sticky top-[60px] z-30 -mx-5 mt-5 bg-creme/95 px-5 py-3 backdrop-blur">
        <div className="flex gap-3">
          <label className="flex min-h-[48px] flex-1 items-center gap-2 rounded-full border-2 border-linha bg-card px-4">
            <span aria-hidden="true">🔍</span>
            <input className="w-full bg-transparent text-tinta outline-none placeholder:text-suave" type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar no catálogo…" aria-label="Buscar" />
          </label>
          <label className="sr-only" htmlFor="ordem">Ordenar por</label>
          <select id="ordem" className="campo min-h-[48px] w-auto rounded-full" value={ordem} onChange={(e) => setOrdem(e.target.value as Ordem)}>
            {Object.entries(ORDENS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Categorias">
          <button type="button" aria-pressed={!cat} className={`chip${!cat ? ' chip-ativo' : ''}`} onClick={() => escolher()}>Tudo</button>
          {c.categories.map((x) => (
            <button key={x.id} type="button" aria-pressed={cat === x.slug} className={`chip${cat === x.slug ? ' chip-ativo' : ''}`} onClick={() => escolher(x.slug)}>{x.name}</button>
          ))}
        </div>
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
