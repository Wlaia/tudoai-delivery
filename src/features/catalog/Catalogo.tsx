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
      (!q || `${i.name} ${i.short_description}`.toLowerCase().includes(q)))
    if (ordem === 'menor') lista.sort((a, b) => a.price - b.price)
    if (ordem === 'maior') lista.sort((a, b) => b.price - a.price)
    if (ordem === 'nome') lista.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
    return lista
  }, [c, cat, busca, ordem])

  const chip = (ativo: boolean) => `flex min-h-[44px] shrink-0 items-center rounded-full border-2 px-4 font-bold ${ativo ? 'border-laranja bg-laranja text-white' : 'border-tinta/20 bg-white'}`
  return (
    <main className="mx-auto max-w-5xl px-5 py-8">
      <h1 className="text-3xl font-extrabold">Catálogo</h1>
      <div className="mt-4 flex gap-2 overflow-x-auto pb-2" role="group" aria-label="Categorias">
        <button className={chip(!cat)} aria-pressed={!cat} onClick={() => setParams({})}>Tudo</button>
        {c.categories.map((x) => (
          <button key={x.id} className={chip(cat === x.slug)} aria-pressed={cat === x.slug} onClick={() => setParams({ cat: x.slug })}>{x.name}</button>
        ))}
      </div>
      <div className="mt-2 grid gap-3 sm:grid-cols-2">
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
