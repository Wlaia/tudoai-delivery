import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { useStore } from '@/features/store/StoreContext'
import { customerHistory, loginCustomer, logoutCustomer, registerCustomer, type CustomerSession } from '@/lib/customerApi'

interface CustomerCtx {
  session: CustomerSession | null
  entrar: (whatsapp: string, pin: string) => Promise<void>
  cadastrar: (p: { name: string; whatsapp: string; pin: string; zoneId?: string | null; address?: string; numero?: string; ref?: string }) => Promise<void>
  atualizarHistorico: () => Promise<void>
  sair: () => void
}

const Ctx = createContext<CustomerCtx | null>(null)
const keyFor = (slug: string) => `tudoai-cliente-${slug}`

const ler = (key: string): CustomerSession | null => {
  try {
    const raw = localStorage.getItem(key)
    const s = raw ? (JSON.parse(raw) as CustomerSession) : null
    if (s && (!s.token || !s.customer)) { localStorage.removeItem(key); return null } // formato antigo guardava o PIN
    return s
  } catch {
    return null
  }
}

export function CustomerProvider({ children }: { children: ReactNode }) {
  const { store } = useStore()
  const slug = store?.slug ?? 'tudoai'
  const storageKey = keyFor(slug)
  const [session, setSession] = useState<CustomerSession | null>(() => ler(storageKey))

  useEffect(() => {
    setSession(ler(storageKey))
  }, [storageKey])

  const gravar = useCallback((s: CustomerSession | null) => {
    setSession(s)
    try {
      if (s) localStorage.setItem(storageKey, JSON.stringify(s))
      else localStorage.removeItem(storageKey)
    } catch {
      /* modo privado */
    }
  }, [storageKey])

  const entrar = useCallback(async (whatsapp: string, pin: string) => {
    if (!store?.id) throw new Error('loja_invalida')
    gravar(await loginCustomer(store.id, whatsapp, pin))
  }, [store?.id, gravar])

  const cadastrar = useCallback(async (p: { name: string; whatsapp: string; pin: string; zoneId?: string | null; address?: string; numero?: string; ref?: string }) => {
    if (!store?.id) throw new Error('loja_invalida')
    const res = await registerCustomer({ storeId: store.id, ...p })
    gravar({ ...res, orders: [] })
  }, [store?.id, gravar])

  const atualizarHistorico = useCallback(async () => {
    if (!store?.id || !session) return
    try {
      const res = await customerHistory(store.id, session.token)
      gravar({ customer: res.customer, token: session.token, orders: res.orders })
    } catch (e) {
      if (e instanceof Error && e.message === 'sessao_invalida') gravar(null)
      else throw e
    }
  }, [store?.id, session, gravar])

  const sair = useCallback(() => {
    if (session) void logoutCustomer(session.token).catch(() => {})
    gravar(null)
  }, [session, gravar])

  return (
    <Ctx.Provider value={{ session, entrar, cadastrar, atualizarHistorico, sair }}>
      {children}
    </Ctx.Provider>
  )
}

export const useCustomer = () => {
  const c = useContext(Ctx)
  if (!c) throw new Error('CustomerProvider ausente')
  return c
}
