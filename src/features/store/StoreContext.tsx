import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { demoStore } from '@/lib/demoData'
import { supabase } from '@/lib/supabase'
import type { Store } from '@/types'

type StoreState =
  | { status: 'loading' }
  | { status: 'not_found' }
  | { status: 'error'; error: string }
  | { status: 'ok'; store: Store }

interface StoreCtx {
  state: StoreState
  store: Store | null
  /** True quando está na raiz '/' do domínio principal (sem slug /l/:slug e sem domínio customizado). */
  isPortalRoot: boolean
  /** Prefixo de rota da loja ('' na raiz ou '/l/<slug>' quando acessada por slug). */
  basePath: string
  /** Prefixa um caminho absoluto ('/catalogo' -> '/l/bar-do-ze/catalogo' ou '/catalogo'). */
  href: (path: string) => string
}

const Ctx = createContext<StoreCtx | null>(null)

const DEFAULT_HOSTS = new Set(['localhost', '127.0.0.1', 'tudoai.snappage.com.br', 'tudoai.com.br'])

const extractSlugFromPath = (pathname: string): string | null => {
  const m = pathname.match(/^\/l\/([^/]+)/)
  return m ? decodeURIComponent(m[1]) : null
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const pathSlug = extractSlugFromPath(pathname)
  const basePath = pathSlug ? `/l/${encodeURIComponent(pathSlug)}` : ''

  const [state, setState] = useState<StoreState>(() =>
    supabase ? { status: 'loading' } : { status: 'ok', store: demoStore },
  )

  useEffect(() => {
    if (!supabase) {
      setState({ status: 'ok', store: { ...demoStore, slug: pathSlug ?? demoStore.slug } })
      return
    }
    let alive = true
    setState({ status: 'loading' })

    const load = async () => {
      try {
        const host = window.location.hostname
        let query = supabase!.from('stores').select('*').eq('active', true)
        if (pathSlug) {
          query = query.eq('slug', pathSlug)
        } else if (host && !DEFAULT_HOSTS.has(host) && !host.endsWith('.sslip.io')) {
          // Tenta domínio customizado primeiro; se não achar, cai para 'tudoai'
          const byDomain = await supabase!.from('stores').select('*').eq('active', true).eq('custom_domain', host).maybeSingle()
          if (byDomain.error) throw new Error(byDomain.error.message)
          if (byDomain.data) {
            if (alive) setState({ status: 'ok', store: normalizeStore(byDomain.data) })
            return
          }
          query = query.eq('slug', 'tudoai')
        } else {
          query = query.eq('slug', 'tudoai')
        }

        const res = await query.maybeSingle()
        if (res.error) throw new Error(res.error.message)
        if (!alive) return
        if (!res.data) setState({ status: 'not_found' })
        else setState({ status: 'ok', store: normalizeStore(res.data) })
      } catch (e) {
        if (alive) setState({ status: 'error', error: e instanceof Error ? e.message : String(e) })
      }
    }

    load()
    return () => { alive = false }
  }, [pathSlug])

  const host = typeof window !== 'undefined' ? window.location.hostname : ''
  const isCustomDomain = Boolean(host && !DEFAULT_HOSTS.has(host) && !host.endsWith('.sslip.io'))
  const isPortalRoot = !pathSlug && !isCustomDomain

  const value = useMemo<StoreCtx>(() => {
    const store = state.status === 'ok' ? state.store : null
    const href = (path: string) => {
      if (!basePath) return path
      return path === '/' ? basePath : `${basePath}${path.startsWith('/') ? path : `/${path}`}`
    }
    return { state, store, isPortalRoot, basePath, href }
  }, [state, isPortalRoot, basePath])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

function normalizeStore(row: Record<string, unknown>): Store {
  return {
    id: String(row.id),
    slug: String(row.slug),
    name: String(row.name),
    segment: String(row.segment ?? 'geral'),
    custom_domain: row.custom_domain ? String(row.custom_domain) : null,
    active: Boolean(row.active),
    same_day_order: Boolean(row.same_day_order ?? true),
    min_order: Number(row.min_order ?? 20),
    free_delivery_from: Number(row.free_delivery_from ?? 80),
  }
}

export const useStore = () => {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useStore deve ser usado dentro de StoreProvider')
  return ctx
}
