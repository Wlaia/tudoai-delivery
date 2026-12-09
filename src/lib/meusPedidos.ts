// Pedidos feitos neste aparelho: guardamos só o código do link (nada de dados pessoais).
const CHAVE = 'bmq-meus-pedidos'
const MAX = 10
export interface PedidoGuardado { token: string; date: string; salvoEm: number }

type Armazem = Pick<Storage, 'getItem' | 'setItem'>
const padrao = (): Armazem | null => { try { return typeof localStorage === 'undefined' ? null : localStorage } catch { return null } }

export function listarPedidos(s: Armazem | null = padrao()): PedidoGuardado[] {
  if (!s) return []
  try {
    const v = JSON.parse(s.getItem(CHAVE) ?? '[]')
    return Array.isArray(v) ? v.filter((p) => p && typeof p.token === 'string') : []
  } catch { return [] }
}

const gravar = (s: Armazem | null, l: PedidoGuardado[]) => { try { s?.setItem(CHAVE, JSON.stringify(l.slice(0, MAX))) } catch { /* modo privado: tudo bem */ } }

/** Guarda (ou sobe para o topo) o pedido. Idempotente. */
export function guardarPedido(token: string, date: string, s: Armazem | null = padrao(), agora = Date.now()) {
  if (!token) return
  gravar(s, [{ token, date, salvoEm: agora }, ...listarPedidos(s).filter((p) => p.token !== token)])
}

export function esquecerPedido(token: string, s: Armazem | null = padrao()) {
  gravar(s, listarPedidos(s).filter((p) => p.token !== token))
}
