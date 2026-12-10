import { ComCatalogo } from '@/components/Estados'
import { Foto } from '@/components/Foto'
import { brl } from '@/lib/format'
import { useCart } from '@/features/cart/CartContext'
import type { Catalog, Pkg } from '@/types'

export function PacoteCard({ p, c, n = 0 }: { p: Pkg; c: Catalog; n?: number }) {
  const { add } = useCart()
  const nomes = p.items.map((pi) => c.items.find((i) => i.id === pi.item_id)?.name).filter(Boolean)
  return (
    <article className="card-festa">
      <Foto path={p.photo} alt={p.name} seed={n} className="aspect-[16/9] w-full" />
      <div className="p-4">
        <h3 className="text-xl font-extrabold">{p.name}</h3>
        <p className="mt-1 text-sm text-tinta/70">{p.description}</p>
        {nomes.length > 0 && <p className="mt-2 text-sm"><b>Inclui:</b> {nomes.join(', ')}</p>}
        <p className="mt-2 text-lg font-bold text-laranja">{brl(p.price)}</p>
        <button className="btn mt-3 w-full" onClick={() => add({ kind: 'package', id: p.id, name: p.name, price: p.price })}>
          Adicionar ao pedido
        </button>
      </div>
    </article>
  )
}

export const Pacotes = () => (
  <ComCatalogo>{(c) => (
    <main className="mx-auto max-w-5xl px-5 py-8">
      <h1 className="text-3xl font-extrabold">Pacotes prontos</h1>
      {c.packages.length === 0 && <p className="mt-6 rounded-festa bg-white p-6 text-center">Em breve teremos pacotes prontos. Enquanto isso, monte a sua festa pelo catálogo.</p>}
      <ul className="mt-6 grid gap-4 min-[480px]:grid-cols-2 lg:grid-cols-3">
        {c.packages.map((p, n) => <li key={p.id}><PacoteCard p={p} c={c} n={n} /></li>)}
      </ul>
    </main>
  )}</ComCatalogo>
)
