import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Search } from 'lucide-react'
import { ComCatalogo, Vazio } from '@/components/Estados'
import { ItemCard } from './ItemCard'
import type { Catalog } from '@/types'

const ORDENS = { padrao: 'Em destaque', menor: 'Menor preço', maior: 'Maior preço', nome: 'Nome (A–Z)' } as const
type Ordem = keyof typeof ORDENS

function Lista({ c }: { c: Catalog }) {
  const [params, setParams] = useSearchParams()
  const cat = params.get('cat') ?? ''
  const [busca, setBusca] = useState(() => params.get('q') ?? '')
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
    <main className="mx-auto max-w-5xl px-4 pb-24 pt-5 sm:px-5">
      <h1 className="text-2xl font-black tracking-tight sm:text-3xl">Cardápio</h1>
      <p className="mt-0.5 hidden text-base text-suave sm:block">Escolha o que você quer e monte seu pedido.</p>
      {/* top = altura do cabeçalho (h-16 + 1px de linha) */}
      <div className="sticky top-[65px] z-30 -mx-4 mt-2 border-b border-linha bg-creme/95 px-4 py-2.5 backdrop-blur sm:-mx-5 sm:px-5">
        <label className="flex min-h-[46px] items-center gap-2.5 rounded-xl border border-linha bg-card px-3.5 focus-within:border-laranja">
          <Search size={18} className="shrink-0 text-suave" aria-hidden="true" />
          <input className="w-full bg-transparent text-base text-tinta outline-none placeholder:text-suave focus-visible:outline-none" type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar no cardápio…" aria-label="Buscar" />
        </label>
        <div className="sem-barra -mx-4 mt-2 flex gap-2 overflow-x-auto px-4 py-0.5 sm:-mx-5 sm:px-5" role="group" aria-label="Categorias">
          <button type="button" aria-pressed={!cat} className={`chip${!cat ? ' chip-ativo' : ''}`} onClick={() => escolher()}>Tudo</button>
          {c.categories.map((x) => (
            <button key={x.id} type="button" aria-pressed={cat === x.slug} className={`chip${cat === x.slug ? ' chip-ativo' : ''}`} onClick={() => escolher(x.slug)}>{x.name}</button>
          ))}
        </div>
      </div>
      <div className="mt-2 flex items-center justify-between gap-3">
        <p className="text-sm text-suave" role="status">{itens.length} {itens.length === 1 ? 'item' : 'itens'}</p>
        <div className="flex items-center gap-1 text-sm">
          <label className="text-suave" htmlFor="ordem">Ordenar:</label>
          <select id="ordem" className="min-h-[44px] rounded-xl bg-creme font-bold text-tinta" value={ordem} onChange={(e) => setOrdem(e.target.value as Ordem)}>
            {Object.entries(ORDENS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
      </div>
      <div className="mt-1">
        {itens.length === 0 ? <Vazio>Nada encontrado. Tente outra busca ou categoria.</Vazio> : (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {itens.map((i, n) => <li key={i.id}><ItemCard item={i} i={n} /></li>)}
          </ul>
        )}
      </div>
    </main>
  )
}

export const Catalogo = () => <ComCatalogo>{(c) => <Lista c={c} />}</ComCatalogo>
