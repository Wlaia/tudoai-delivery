import type { ReactNode } from 'react'
import { useCatalogState } from '@/features/catalog/CatalogContext'
import type { Catalog } from '@/types'

export const Carregando = () => (
  <div className="mx-auto max-w-5xl px-5 py-16" role="status" aria-live="polite">
    <div className="h-8 w-48 animate-pulse rounded-full bg-amarelo/40" />
    <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
      {[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="h-40 animate-pulse rounded-2xl border border-linha bg-card" />)}
    </div>
    <span className="sr-only">Carregando…</span>
  </div>
)

export const Vazio = ({ children }: { children: ReactNode }) => (
  <p className="rounded-2xl border border-linha bg-card p-8 text-center text-suave">{children}</p>
)

/** Renderiza os filhos só com o catálogo carregado; trata carregando e erro. */
export function ComCatalogo({ children }: { children: (c: Catalog) => ReactNode }) {
  const { state, retry } = useCatalogState()
  if (state.status === 'loading') return <Carregando />
  if (state.status === 'error')
    return (
      <div className="mx-auto max-w-md px-5 py-16 text-center">
        <p className="font-bold">Não conseguimos carregar o catálogo.</p>
        <button className="btn mt-4" onClick={retry}>Tentar de novo</button>
      </div>
    )
  return <>{children(state.catalog)}</>
}
