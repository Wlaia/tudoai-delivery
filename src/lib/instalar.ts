/** Aviso de instalação do painel. O navegador não deixa instalar sozinho: dá para pedir (Android) ou ensinar (iPhone). */
export type ModoInstalacao = 'android' | 'ios' | 'navegador-interno' | null

export function modoInstalacao({ ua, instalado, toques }: { ua: string; instalado: boolean; toques: number }): ModoInstalacao {
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && toques > 1) // iPad se apresenta como Mac
  if (instalado || (!ios && !/Android/.test(ua))) return null
  if (/Instagram|FBAN|FBAV|FB_IAB|WhatsApp|; wv\)/.test(ua)) return 'navegador-interno'
  return ios ? 'ios' : 'android'
}

interface PedidoDeInstalacao extends Event { prompt: () => Promise<unknown> }
let pedido: PedidoDeInstalacao | null = null
// o Android dispara isso cedo, antes de a tela montar: guarda para o botão "Instalar"
if (typeof window !== 'undefined') window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); pedido = e as PedidoDeInstalacao })
export const podePedirInstalacao = () => pedido !== null
export async function pedirInstalacao() {
  const p = pedido
  pedido = null // o navegador só deixa usar uma vez
  await p?.prompt()
}
