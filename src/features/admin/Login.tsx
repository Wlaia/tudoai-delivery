import { useState, type FormEvent } from 'react'
import { Flor } from '@/components/Flor'
import { Credito } from '@/components/Credito'
import { useAuth } from './AuthContext'

export function AdminGate({ children }: { children: React.ReactNode }) {
  const { estado, entrar, sair } = useAuth()
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  if (estado === 'admin') return <>{children}</>
  if (estado === 'carregando') return <p className="p-10 text-center font-bold" role="status">Carregando…</p>
  if (estado === 'sem-supabase')
    return <main className="mx-auto max-w-md p-6"><p className="rounded-festa bg-white p-6">O painel precisa do Supabase configurado. Veja o README (variáveis <code>VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_ANON_KEY</code>).</p><Credito className="mt-6" /></main>
  if (estado === 'nao-admin')
    return (
      <main className="mx-auto max-w-md p-6">
        <p role="alert" className="rounded-festa bg-white p-6 font-bold">Esta conta não tem acesso ao painel. Peça para cadastrarem seu usuário como administradora.</p>
        <button className="btn mt-4" onClick={sair}>Sair</button>
        <Credito className="mt-6" />
      </main>
    )
  const enviar = async (e: FormEvent) => {
    e.preventDefault(); setEnviando(true); setErro('')
    setErro((await entrar(email.trim(), senha)) ?? ''); setEnviando(false)
  }
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-6">
      <Flor className="mx-auto h-20 w-auto" />
      <h1 className="mt-2 text-center text-3xl font-extrabold">Bem Me Quer</h1>
      <p className="text-center">Painel da proprietária</p>
      <form onSubmit={enviar} className="mt-6 space-y-4">
        <div><label htmlFor="email" className="block font-bold">E-mail</label>
          <input id="email" type="email" autoComplete="username" required className="campo" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div><label htmlFor="senha" className="block font-bold">Senha</label>
          <input id="senha" type="password" autoComplete="current-password" required className="campo" value={senha} onChange={(e) => setSenha(e.target.value)} /></div>
        {erro && <p role="alert" className="font-bold" style={{ color: '#B3261E' }}>{erro}</p>}
        <button className="btn w-full disabled:opacity-60" disabled={enviando}>{enviando ? 'Entrando…' : 'Entrar'}</button>
      </form>
      <Credito className="mt-8 text-tinta/70" />
    </main>
  )
}
