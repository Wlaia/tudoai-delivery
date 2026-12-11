import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { Credito } from '@/components/Credito'
import { useStore } from '@/features/store/StoreContext'
import { AvisoInstalar } from './AvisoInstalar'
import { AdminGate } from './Login'
import { countPending } from './adminApi'

const ABAS = [
  { to: '/admin', end: true, icon: '🏠', t: 'Início' }, { to: '/admin/pedidos', icon: '📋', t: 'Pedidos' },
  { to: '/admin/agenda', icon: '📅', t: 'Agenda' }, { to: '/admin/catalogo', icon: '🎈', t: 'Catálogo' }, { to: '/admin/mais', icon: '☰', t: 'Mais' },
]

function Casca() {
  const { store, href } = useStore()
  const { pathname } = useLocation()
  const largo = pathname.endsWith('/pedidos')
  const [pend, setPend] = useState(0)
  const [aviso, setAviso] = useState(false)
  const anterior = useRef<number | null>(null)
  useEffect(() => {
    let vivo = true
    const checar = () => countPending().then((n) => {
      if (!vivo) return
      if (anterior.current !== null && n > anterior.current) setAviso(true) // alerta dentro do app
      anterior.current = n; setPend(n)
    }, () => {})
    checar(); const id = setInterval(checar, 30000)
    return () => { vivo = false; clearInterval(id) }
  }, [])
  return (
    <div className="min-h-screen pb-24">
      <title>{`Painel · ${store?.name ?? 'TudoAi'}`}</title>
      {aviso && (
        <div role="alert" className="sticky top-0 z-50 flex items-center justify-between gap-2 bg-laranja px-4 py-3 font-bold text-white">
          <span>🎉 Nova pedido chegou!</span>
          <NavLink to={href('/admin/pedidos')} className="min-h-[44px] content-center underline" onClick={() => setAviso(false)}>Ver</NavLink>
        </div>
      )}
      <div className={`mx-auto px-4 py-5 ${largo ? 'max-w-6xl' : 'max-w-2xl'}`}><Outlet /></div>
      <Credito className="px-4 pb-2 text-suave" />
      <nav aria-label="Painel" className="fixed inset-x-0 bottom-0 z-40 border-t border-linha bg-creme pb-[env(safe-area-inset-bottom)]">
        <ul className="mx-auto grid max-w-2xl grid-cols-5">
          {ABAS.map((a) => (
            <li key={a.to}>
              <NavLink to={href(a.to)} end={a.end}
                className={({ isActive }) => `relative flex min-h-[56px] flex-col items-center justify-center text-xs font-bold ${isActive ? 'text-laranja' : ''}`}>
                <span aria-hidden className="text-xl">{a.icon}</span>{a.t}
                {a.t === 'Pedidos' && pend > 0 && <span aria-label={`${pend} pendentes`} className="absolute right-3 top-1 min-w-[20px] rounded-full bg-coral px-1 text-center text-xs text-white" style={{ background: '#B3261E' }}>{pend}</span>}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
export const AdminLayout = () => <><AvisoInstalar /><AdminGate><Casca /></AdminGate></>
