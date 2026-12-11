import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { useStore } from '@/features/store/StoreContext'
import { supabase } from '@/lib/supabase'
import { setAdminStoreId } from './adminApi'

type Estado = 'carregando' | 'sem-supabase' | 'deslogado' | 'nao-admin' | 'admin'
const Ctx = createContext<{ estado: Estado; entrar: (e: string, s: string) => Promise<string | null>; sair: () => Promise<void> } | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const { store } = useStore()
  const [estado, setEstado] = useState<Estado>(supabase ? 'carregando' : 'sem-supabase')

  useEffect(() => {
    setAdminStoreId(store?.id ?? null)
  }, [store?.id])

  useEffect(() => {
    if (!supabase) return
    if (!store?.id) { setEstado('carregando'); return }
    let ativo = true
    const checar = async () => {
      const { data } = await supabase!.auth.getSession()
      if (!ativo) return
      if (!data.session) return setEstado('deslogado')
      const r = await supabase!.rpc('is_store_admin', { p_store: store.id })
      if (!ativo) return
      setEstado(r.data === true ? 'admin' : 'nao-admin')
    }
    checar()
    const { data: sub } = supabase.auth.onAuthStateChange(() => { checar() })
    return () => { ativo = false; sub.subscription.unsubscribe() }
  }, [store?.id])

  const entrar = async (email: string, senha: string) => {
    const r = await supabase!.auth.signInWithPassword({ email, password: senha })
    return r.error ? 'E-mail ou senha incorretos.' : null
  }
  const sair = async () => { await supabase?.auth.signOut(); setEstado('deslogado') }
  return <Ctx.Provider value={{ estado, entrar, sair }}>{children}</Ctx.Provider>
}
export const useAuth = () => { const c = useContext(Ctx); if (!c) throw new Error('AuthProvider ausente'); return c }
