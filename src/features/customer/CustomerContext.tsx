import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { useStore } from '@/features/store/StoreContext'
import { loginCustomer, registerCustomer, type CustomerOrder, type CustomerProfile, type CustomerSession } from '@/lib/customerApi'

interface CustomerCtx {
  session: CustomerSession | null
  entrar: (whatsapp: string, pin: string) => Promise<void>
  cadastrar: (p: { name: string; whatsapp: string; pin: string; zoneId?: string | null; address?: string; numero?: string; ref?: string }) => Promise<void>
  atualizarHistorico: () => Promise<void>
  definirSessao: (customer: CustomerProfile, pin: string, orders?: CustomerOrder[]) => void
  sair: () => void
}

const Ctx = createContext<CustomerCtx | null>(null)
const keyFor = (slug: string) => `tudoai-cliente-${slug}`

const ler = (key: string): CustomerSession | null => {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as CustomerSession) : null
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
    const res = await loginCustomer(store.id, whatsapp, pin)
    gravar({ customer: res.customer, pin, orders: res.orders })
  }, [store?.id, gravar])

  const cadastrar = useCallback(async (p: { name: string; whatsapp: string; pin: string; zoneId?: string | null; address?: string; numero?: string; ref?: string }) => {
    if (!store?.id) throw new Error('loja_invalida')
    const customer = await registerCustomer({ storeId: store.id, ...p })
    gravar({ customer, pin: p.pin, orders: [] })
  }, [store?.id, gravar])

  const atualizarHistorico = useCallback(async () => {
    if (!store?.id || !session) return
    const res = await loginCustomer(store.id, session.customer.whatsapp, session.pin)
    gravar({ customer: res.customer, pin: session.pin, orders: res.orders })
  }, [store?.id, session, gravar])

  const definirSessao = useCallback((customer: CustomerProfile, pin: string, orders: CustomerOrder[] = []) => {
    gravar({ customer, pin, orders })
  }, [gravar])

  const sair = useCallback(() => gravar(null), [gravar])

  return (
    <Ctx.Provider value={{ session, entrar, cadastrar, atualizarHistorico, definirSessao, sair }}>
      {children}
    </Ctx.Provider>
  )
}

export const useCustomer = () => {
  const c = useContext(Ctx)
  if (!c) throw new Error('CustomerProvider ausente')
  return c
}
