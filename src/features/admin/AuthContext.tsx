import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { supabase } from '@/lib/supabase'

type Estado = 'carregando' | 'sem-supabase' | 'deslogado' | 'nao-admin' | 'admin'
const Ctx = createContext<{ estado: Estado; entrar: (e: string, s: string) => Promise<string | null>; sair: () => Promise<void> } | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<Estado>(supabase ? 'carregando' : 'sem-supabase')

  useEffect(() => {
    if (!supabase) return
    const checar = async () => {
      const { data } = await supabase!.auth.getSession()
      if (!data.session) return setEstado('deslogado')
      const r = await supabase!.rpc('is_admin')
      setEstado(r.data === true ? 'admin' : 'nao-admin')
    }
    checar()
    const { data: sub } = supabase.auth.onAuthStateChange(() => { checar() })
    return () => sub.subscription.unsubscribe()
  }, [])

  const entrar = async (email: string, senha: string) => {
    const r = await supabase!.auth.signInWithPassword({ email, password: senha })
    return r.error ? 'E-mail ou senha incorretos.' : null
  }
  const sair = async () => { await supabase?.auth.signOut(); setEstado('deslogado') }
  return <Ctx.Provider value={{ estado, entrar, sair }}>{children}</Ctx.Provider>
}
export const useAuth = () => { const c = useContext(Ctx); if (!c) throw new Error('AuthProvider ausente'); return c }
