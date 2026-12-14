import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { ClipboardList, Home, Menu, Moon, Package, ShoppingBag, Sun, UtensilsCrossed, X } from 'lucide-react'
import { Credito } from '@/components/Credito'
import { Logo } from '@/components/Logo'
import { isDemo, loadBooking, photoUrl } from '@/lib/api'
import { brl, waLink } from '@/lib/format'
import { esquecerPedido, listarPedidos } from '@/lib/meusPedidos'
import { faltaParaFreteGratis, temFreteGratis } from '@/lib/pricing'
import { useCart } from '@/features/cart/CartContext'
import { useCatalogState } from '@/features/catalog/CatalogContext'
import { useStore } from '@/features/store/StoreContext'
import { lojaAberta, rotuloHorario, useAgora } from '@/lib/horario'

const nav = [
  { to: '/', label: 'Início', icone: Home },
  { to: '/catalogo', label: 'Catálogo', icone: UtensilsCrossed },
  { to: '/pacotes', label: 'Pacotes', icone: Package },
  { to: '/meus-pedidos', label: 'Meus pedidos', icone: ClipboardList },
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
  const agora = useAgora()
  const horas = state.status === 'ok' ? state.catalog.settings : null
  const logo = photoUrl(horas?.logo)
  // loja com marca própria aparece com o nome dela; a loja padrão sem logo continua TUDO AÍ
  const nomeLoja = store && (logo || store.slug !== 'tudoai') ? horas?.company_name || store.name : undefined
  const abertoAgora = lojaAberta(horas?.opens_at, horas?.closes_at, agora)
  const rotulo = rotuloHorario(horas?.opens_at, horas?.closes_at)
  const subtotal = lines.reduce((soma, linha) => soma + linha.price * linha.qty, 0)
  const mostrarSacola = count > 0 && !pathname.endsWith('/carrinho') && !pathname.includes('/pedido/') && !pathname.includes('/admin')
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
      <header className="sticky top-0 z-40 border-b border-linha bg-creme/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-2 pl-4 pr-2 sm:pr-4">
          <Link to={href('/')} aria-label={`${nomeLoja ?? store?.name ?? 'TudoAi Delivery'} — voltar para o início`} aria-describedby={horas ? 'status-loja' : undefined} className="min-w-0 shrink">
            <Logo nome={nomeLoja} imagem={logo} sub={horas ? (
              <span id="status-loja" className="mt-1 flex items-center gap-1.5 whitespace-nowrap font-estreita text-[11px] font-bold uppercase tracking-wide">
                <span className={`h-2 w-2 rounded-full ${abertoAgora ? 'bg-verde' : 'bg-laranja'}`} aria-hidden="true" />
                <span>{abertoAgora ? 'Aberto agora' : 'Fechado'}</span>
                {rotulo && <span className="hidden font-medium text-suave min-[400px]:inline">· {rotulo}</span>}
              </span>
            ) : undefined} />
          </Link>
          <div ref={caixa} className="flex items-center gap-1 sm:gap-2">
            <nav aria-label="Principal" className="hidden items-center gap-1 md:flex">
              {nav.map((n) => (
                <NavLink key={n.to} to={href(n.to)} end={n.to === '/'} className={({ isActive }) => `flex min-h-[44px] items-center whitespace-nowrap rounded-xl px-3 text-sm font-bold lg:px-4 lg:text-base${isActive ? ' bg-amarelo text-[#16130f]' : ''}`}>
                  {n.label}
                </NavLink>
              ))}
            </nav>
            <button type="button" onClick={alternarTema} aria-label={escuro ? 'Usar tema claro' : 'Usar tema escuro'} className="flex h-11 w-11 items-center justify-center rounded-xl text-tinta hover:bg-card">
              {escuro ? <Sun size={22} strokeWidth={2} aria-hidden="true" /> : <Moon size={22} strokeWidth={2} aria-hidden="true" />}
            </button>
            <Link to={href('/carrinho')} aria-label={`Meu pedido, ${count} itens`} className="relative flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-xl bg-laranja px-2.5 font-extrabold text-white">
              <ShoppingBag size={20} strokeWidth={2.2} aria-hidden="true" />
              {count > 0 && <span>{count}</span>}
            </Link>
            <button type="button" aria-label="Abrir menu" aria-expanded={aberto} aria-controls="menu-topo" onClick={() => setAberto((v) => !v)} className="flex h-11 w-11 items-center justify-center rounded-xl text-tinta hover:bg-card md:hidden">
              {aberto ? <X size={24} strokeWidth={2.2} aria-hidden="true" /> : <Menu size={24} strokeWidth={2.2} aria-hidden="true" />}
            </button>
            {aberto && (
              <div id="menu-topo" className="absolute left-0 right-0 top-full z-50 border-b border-linha bg-card p-2 shadow-lg md:hidden">
                {nav.map((n) => (
                  <NavLink key={n.to} to={href(n.to)} end={n.to === '/'} className={({ isActive }) => `flex min-h-[52px] items-center gap-3 rounded-xl px-3 text-base font-extrabold${isActive ? ' bg-amarelo text-[#16130f]' : ''}`}>
                    <n.icone size={20} strokeWidth={2.2} aria-hidden="true" />
                    {n.label}
                  </NavLink>
                ))}
                <a href={waLink(wa, 'Olá! Vim pelo site.')} className="btn mt-2 flex min-h-[48px] w-full">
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
