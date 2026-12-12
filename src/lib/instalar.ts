/** Aviso de instalação do painel. O navegador não deixa instalar sozinho: dá para pedir (Android/Desktop) ou ensinar (iPhone). */
export type ModoInstalacao = 'android' | 'ios' | 'navegador-interno' | null

export function modoInstalacao({ ua, instalado, toques }: { ua: string; instalado: boolean; toques: number }): ModoInstalacao {
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && toques > 1) // iPad se apresenta como Mac
  if (instalado || (!ios && !/Android/.test(ua))) return null
  if (/Instagram|FBAN|FBAV|FB_IAB|WhatsApp|; wv\)/.test(ua)) return 'navegador-interno'
  return ios ? 'ios' : 'android'
}

export const estaInstalado = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true)

interface PedidoDeInstalacao extends Event {
  prompt: () => Promise<void>
  userChoice?: Promise<{ outcome: 'accepted' | 'dismissed' }>
}
let pedido: PedidoDeInstalacao | null = null
const ouvintes = new Set<() => void>()

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    pedido = e as PedidoDeInstalacao
    ouvintes.forEach((fn) => fn())
  })
  window.addEventListener('appinstalled', () => {
    pedido = null
    ouvintes.forEach((fn) => fn())
  })
}

export const podePedirInstalacao = () => pedido !== null

export function onInstalacaoDisponivel(fn: () => void): () => void {
  ouvintes.add(fn)
  return () => { ouvintes.delete(fn) }
}

export async function pedirInstalacao(): Promise<'accepted' | 'dismissed' | null> {
  const p = pedido
  pedido = null
  if (!p) return null
  await p.prompt()
  const res = await p.userChoice?.catch(() => undefined)
  ouvintes.forEach((fn) => fn())
  return res?.outcome ?? null
}
