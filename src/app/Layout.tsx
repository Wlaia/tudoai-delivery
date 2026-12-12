import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Credito } from '@/components/Credito'
import { Logo } from '@/components/Logo'
import { isDemo, loadBooking } from '@/lib/api'
import { brl, waLink } from '@/lib/format'
import { esquecerPedido, listarPedidos } from '@/lib/meusPedidos'
import { faltaParaFreteGratis, temFreteGratis } from '@/lib/pricing'
import { useCart } from '@/features/cart/CartContext'
import { useCatalogState } from '@/features/catalog/CatalogContext'
import { useStore } from '@/features/store/StoreContext'

const nav = [
  { to: '/', label: 'Início', end: true },
  { to: '/catalogo', label: 'Catálogo' },
  { to: '/pacotes', label: 'Pacotes' },
  { to: '/meus-pedidos', label: 'Meus pedidos' },
]

export function Layout() {
  const { count, lines } = useCart()
  const { state } = useCatalogState()
  const { store, href } = useStore()
  const wa = state.status === 'ok' ? state.catalog.settings.whatsapp : '5524992777262'
  const [aberto, setAberto] = useState(false)
  const [escuro, setEscuro] = useState(() => document.documentElement.classList.contains('dark'))
  const caixa = useRef<HTMLDivElement>(null)
  const { pathname } = useLocation()
  useEffect(() => setAberto(false), [pathname])
  useEffect(() => {
    if (!aberto) return
    const fora = (e: MouseEvent) => {
      if (!caixa.current?.contains(e.target as Node)) setAberto(false)
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAberto(false)
    }
    document.addEventListener('mousedown', fora)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', fora)
      document.removeEventListener('keydown', esc)
    }
  }, [aberto])
  const [ultimo, setUltimo] = useState<string | null>(null)
  useEffect(() => {
    const slug = store?.slug ?? 'tudoai'
    const tok = listarPedidos(undefined, slug)[0]?.token ?? null
    setUltimo(tok)
    if (!tok || isDemo) return
    let vivo = true
    loadBooking(tok).then((v) => {
      if (!vivo) return
      if (!v || ['realizado', 'recusado', 'cancelado'].includes(v.status)) {
        esquecerPedido(tok, undefined, slug)
        setUltimo(null)
      }
    }, () => {})
    return () => { vivo = false }
  }, [pathname, store?.slug])
  const insta = state.status === 'ok' ? state.catalog.settings.instagram : 'tudoai'
  const hora = new Date().getHours()
  const abertoAgora = hora >= 10 && hora < 23
  const subtotal = lines.reduce((soma, linha) => soma + linha.price * linha.qty, 0)
  const mostrarSacola = count > 0 && pathname !== '/carrinho' && !pathname.startsWith('/pedido/') && !pathname.startsWith('/admin')
  const alternarTema = () => {
    const proximo = !escuro
    setEscuro(proximo)
    document.documentElement.classList.toggle('dark', proximo)
    try {
      localStorage.setItem('tudoai-tema', proximo ? 'escuro' : 'claro')
    } catch {
      /* armazenamento indisponivel */
    }
  }
  const gratis = temFreteGratis(lines)
  const faltaGratis = faltaParaFreteGratis(lines)
  return (
    <>
      {isDemo && <p className="border-b border-linha bg-card px-3 py-1 text-center text-xs font-medium text-suave">Modo demonstração — dados de exemplo</p>}
      <header className="sticky top-0 z-40 border-b border-tinta/10 bg-creme/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-2.5">
          <div className="flex items-center gap-3">
            <Link to={href('/')} aria-label={`${store?.name ?? 'TudoAi Delivery'} — voltar para o início`}>
              <Logo />
            </Link>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-linha bg-card px-2.5 py-1 font-estreita text-xs font-bold uppercase tracking-wide">
              <span className={`h-2 w-2 rounded-full ${abertoAgora ? 'bg-verde' : 'bg-laranja'}`} aria-hidden="true" />
              <span>{abertoAgora ? 'Aberto agora' : 'Fechado'}</span>
              <span className="hidden font-normal text-suave md:inline">· 10h–23h</span>
            </span>
          </div>
          <div ref={caixa} className="flex items-center gap-2">
            <nav aria-label="Principal" className="hidden items-center gap-1 sm:flex">
              {nav.map((n) => (
                <NavLink key={n.to} to={href(n.to)} end={n.to === '/'} className={({ isActive }) => `flex min-h-[44px] items-center rounded-full px-4 text-base font-bold${isActive ? ' bg-amarelo text-[#16130f]' : ''}`}>
                  {n.label}
                </NavLink>
              ))}
            </nav>
            <button type="button" onClick={alternarTema} aria-label={escuro ? 'Usar tema claro' : 'Usar tema escuro'} className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-linha bg-card text-tinta">
              {escuro ? (
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8Z" />
                </svg>
              )}
            </button>
            <Link to={href('/carrinho')} aria-label={`Meu pedido, ${count} itens`} className="relative flex min-h-[48px] min-w-[48px] items-center justify-center rounded-full bg-laranja px-3 font-bold text-white">
              <span aria-hidden>🛒</span>
              {count > 0 && <span className="ml-1">{count}</span>}
            </Link>
            <button type="button" aria-label="Abrir menu" aria-expanded={aberto} aria-controls="menu-topo" onClick={() => setAberto((v) => !v)} className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-laranja bg-card sm:hidden">
              <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="text-laranja" aria-hidden="true">
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            {aberto && (
              <div id="menu-topo" className="absolute left-0 right-0 top-full z-50 border-b border-tinta/10 bg-creme py-2 shadow-lg sm:hidden">
                {nav.map((n) => (
                  <NavLink key={n.to} to={href(n.to)} end={n.to === '/'} className={({ isActive }) => `flex min-h-[52px] items-center px-5 text-lg font-extrabold${isActive ? ' bg-amarelo text-[#16130f]' : ''}`}>
                    {n.label}
                  </NavLink>
                ))}
                <a href={waLink(wa, 'Olá! Vim pelo site.')} className="mx-5 mt-2 flex min-h-[48px] items-center justify-center rounded-full bg-laranja font-bold text-white">
                  Falar no WhatsApp
                </a>
              </div>
            )}
          </div>
        </div>
      </header>
      {ultimo && !pathname.includes('/pedido/') && !pathname.includes('/admin') && (
        <Link to={href(`/pedido/${ultimo}`)} className="flex min-h-[40px] items-center justify-center bg-amarelo px-4 py-1.5 text-center text-sm font-extrabold text-[#16130f] transition hover:brightness-95">
          Você tem um pedido ativo · Acompanhar meu pedido ›
        </Link>
      )}
      <Outlet />
      {mostrarSacola && (
        <>
          <Link to={href('/carrinho')} className="fixed inset-x-3 bottom-3 z-40 mx-auto flex max-w-2xl items-center justify-between gap-3 rounded-2xl bg-laranja px-4 py-3 text-white shadow-xl transition hover:bg-coral">
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/20 text-sm font-black">{count}</span>
              <div className="leading-tight">
                <p className="text-sm font-extrabold">Ver sacola</p>
                <p className="text-xs text-white/85">
                  {gratis ? 'Frete grátis garantido!' : `Faltam ${brl(faltaGratis / 100)} p/ frete grátis`}
                </p>
              </div>
            </div>
            <span className="text-base font-black">{brl(subtotal)}</span>
          </Link>
          <div aria-hidden="true" className="h-20" />
        </>
      )}
      <footer className="mt-12 bg-[#16130f] px-5 py-10 text-[#f5f1e8] dark:border-t dark:border-linha">
        <div className="mx-auto max-w-5xl space-y-2">
          <Logo onDark />
          <p className="text-sm text-[#f5f1e8]/80">Delivery rápido e retirada no local · Angra dos Reis (RJ)</p>
          <p className="flex flex-wrap gap-x-6">
            <a className="inline-flex min-h-[44px] items-center underline" href={waLink(wa, 'Olá! Vim pelo site.')}>
              WhatsApp
            </a>
            <a className="inline-flex min-h-[44px] items-center underline" href={`https://instagram.com/${insta}`}>
              @{insta}
            </a>
          </p>
          <Credito className="border-t border-white/20 pt-3" />
        </div>
      </footer>
    </>
  )
}
