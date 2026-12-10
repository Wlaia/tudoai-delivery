import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useCart } from '@/features/cart/CartContext'
import { useCatalogState } from '@/features/catalog/CatalogContext'
import { Flor } from '@/components/Flor'
import { Credito } from '@/components/Credito'
import { FundoFlores } from '@/components/FundoFlores'
import { isDemo } from '@/lib/api'
import { waLink } from '@/lib/format'
import { listarPedidos } from '@/lib/meusPedidos'

const nav = [{ to: '/', label: 'Início' }, { to: '/catalogo', label: 'Catálogo' }, { to: '/pacotes', label: 'Pacotes' }]

export function Layout() {
  const { count } = useCart()
  const { state } = useCatalogState()
  const wa = state.status === 'ok' ? state.catalog.settings.whatsapp : '5524999034081'
  const [aberto, setAberto] = useState(false)
  const caixa = useRef<HTMLDivElement>(null)
  const { pathname } = useLocation()
  useEffect(() => setAberto(false), [pathname])
  useEffect(() => {
    if (!aberto) return
    const fora = (e: MouseEvent) => { if (!caixa.current?.contains(e.target as Node)) setAberto(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setAberto(false) }
    document.addEventListener('mousedown', fora)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', fora); document.removeEventListener('keydown', esc) }
  }, [aberto])
  const [ultimo, setUltimo] = useState<string | null>(null)
  useEffect(() => setUltimo(listarPedidos()[0]?.token ?? null), [pathname])
  const insta = state.status === 'ok' ? state.catalog.settings.instagram : 'eventosbemmequer13'
  return (
    <>
      <FundoFlores />
      {isDemo && <p className="bg-tinta px-3 py-1 text-center text-sm text-creme">Modo demonstração — dados de exemplo</p>}
      <header className="sticky top-0 z-40 border-b border-tinta/10 bg-creme/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-2">
          <Link to="/" className="flex min-h-[44px] items-center gap-1 whitespace-nowrap font-titulo text-base font-extrabold min-[400px]:text-lg">
            <Flor className="h-9 w-auto" /> Bem Me Quer
          </Link>
          <div ref={caixa} className="flex items-center gap-2">
            <nav aria-label="Principal" className="hidden items-center gap-1 sm:flex">
              {nav.map((n) => (
                <NavLink key={n.to} to={n.to} end={n.to === '/'}
                  className={({ isActive }) => `flex min-h-[44px] items-center rounded-full px-4 text-base font-bold ${isActive ? 'bg-amarelo' : ''}`}>
                  {n.label}
                </NavLink>
              ))}
            </nav>
            <Link to="/carrinho" aria-label={`Meu pedido, ${count} itens`}
              className="relative flex min-h-[48px] min-w-[48px] items-center justify-center rounded-full bg-laranja px-3 font-bold text-white">
              <span aria-hidden>🛒</span>
              {count > 0 && <span className="ml-1">{count}</span>}
            </Link>
            <button type="button" aria-label="Abrir menu" aria-expanded={aberto} aria-controls="menu-topo" onClick={() => setAberto((v) => !v)}
              className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-laranja bg-white sm:hidden">
              <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="text-laranja" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
            </button>
            {aberto && (
              <div id="menu-topo" className="absolute left-0 right-0 top-full z-50 border-b border-tinta/10 bg-creme py-2 shadow-lg sm:hidden">
                {nav.map((n) => (
                  <NavLink key={n.to} to={n.to} end={n.to === '/'}
                    className={({ isActive }) => `flex min-h-[52px] items-center px-5 text-lg font-extrabold ${isActive ? 'bg-amarelo' : ''}`}>
                    {n.label}
                  </NavLink>
                ))}
                <a href={waLink(wa, 'Olá! Vim pelo site.')} className="mx-5 mt-2 flex min-h-[48px] items-center justify-center rounded-full bg-laranja font-bold text-white">Falar no WhatsApp</a>
              </div>
            )}
          </div>
        </div>
      </header>
      {ultimo && !pathname.startsWith('/pedido/') && !pathname.startsWith('/admin') && (
        <Link to={`/pedido/${ultimo}`} className="flex min-h-[48px] items-center justify-center bg-amarelo px-4 text-center font-extrabold">
          🎉 Você tem uma pré-reserva · Acompanhar meu pedido ›
        </Link>
      )}
      <Outlet />
      <footer className="mt-12 bg-tinta px-5 py-10 text-creme">
        <div className="mx-auto max-w-5xl space-y-2">
          <p className="flex items-center gap-2 font-titulo text-xl font-extrabold"><Flor className="h-10 w-auto" /> Bem Me Quer Festas e Eventos</p>
          <p>Parque Mambucaba, Perequê · Angra dos Reis (RJ)</p>
          <p className="flex flex-wrap gap-x-6">
            <a className="inline-flex min-h-[44px] items-center underline" href={waLink(wa, 'Olá! Vim pelo site.')}>WhatsApp</a>
            <a className="inline-flex min-h-[44px] items-center underline" href={`https://instagram.com/${insta}`}>@{insta}</a>
          </p>
          <Credito className="border-t border-creme/20 pt-3" />
        </div>
      </footer>
    </>
  )
}
