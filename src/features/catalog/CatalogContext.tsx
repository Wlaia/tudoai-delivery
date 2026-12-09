import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { loadCatalog } from '@/lib/api'
import type { Catalog } from '@/types'

type State = { status: 'loading' } | { status: 'error' } | { status: 'ok'; catalog: Catalog }
const Ctx = createContext<{ state: State; retry: () => void } | null>(null)

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ status: 'loading' })
  const [n, setN] = useState(0)
  useEffect(() => {
    let vivo = true
    setState({ status: 'loading' })
    loadCatalog().then((catalog) => vivo && setState({ status: 'ok', catalog }), () => vivo && setState({ status: 'error' }))
    return () => { vivo = false }
  }, [n])
  return <Ctx.Provider value={{ state, retry: () => setN((x) => x + 1) }}>{children}</Ctx.Provider>
}
export const useCatalogState = () => { const c = useContext(Ctx); if (!c) throw new Error('CatalogProvider ausente'); return c }
