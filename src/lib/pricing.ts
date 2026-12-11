import type { CartLine, Catalog, Pkg } from '@/types'

const cents = (n: number) => Math.round(n * 100) / 100

export function cartTotals(lines: CartLine[], fee: number, depositPercent: number, fixo: number | null = null) {
  const items = cents(lines.reduce((s, l) => s + l.price * l.qty, 0))
  const total = cents(items + fee)
  return { items, fee, total, deposit: fixo === null ? cents((total * depositPercent) / 100) : Math.min(fixo, total) }
}

/**
 * Pedido com buffet (avulso ou dentro de pacote): sinal = valor fixo pelo buffet + percentual dos outros itens.
 * Devolve null quando não há buffet (ou o fixo está em 0): vale o percentual de sempre. O banco repete a conta.
 */
export function sinalBuffet(lines: CartLine[], c: Catalog, pct: number): number | null {
  const valor = Number(c.settings.deposit_buffet ?? 500)
  if (!(valor > 0)) return null
  const buffet = c.categories.find((x) => x.slug === 'buffet')?.id
  const eBuffet = (l: CartLine) => Object.keys(itemNeeds([l], c.packages)).some((id) => c.items.find((i) => i.id === id)?.category_id === buffet)
  if (!lines.some(eBuffet)) return null
  const soma = (xs: CartLine[]) => xs.reduce((s, l) => s + l.price * l.qty, 0)
  return cents(Math.min(valor, soma(lines.filter(eBuffet))) + (soma(lines.filter((l) => !eBuffet(l))) * pct) / 100)
}

/** Quantas unidades de cada item o carrinho exige (avulso + dentro de pacotes). */
export function itemNeeds(lines: CartLine[], packages: Pkg[]): Record<string, number> {
  const need: Record<string, number> = {}
  for (const l of lines) {
    if (l.kind === 'item') need[l.id] = (need[l.id] ?? 0) + l.qty
    else for (const pi of packages.find((p) => p.id === l.id)?.items ?? [])
      need[pi.item_id] = (need[pi.item_id] ?? 0) + l.qty * pi.qty
  }
  return need
}

/** Ids dos itens que faltam na data, dado o disponível de cada um. */
export function unavailableItems(need: Record<string, number>, available: Record<string, number>): string[] {
  return Object.entries(need).filter(([id, n]) => (available[id] ?? 0) < n).map(([id]) => id)
}

/** Regras de entrega do modelo TudoAi: frete grátis e pedido mínimo (valores em centavos). */
export const FREE_DELIVERY_FROM_CENTS = 8000
export const MIN_ORDER_CENTS = 2000

/** Subtotal dos itens do carrinho, em centavos. */
export function subtotalCents(lines: CartLine[]): number {
  return Math.round(lines.reduce((s, l) => s + l.price * l.qty, 0) * 100)
}

/** Frete grátis a partir de R$ 80 em itens (só vale para entrega; retirada não tem taxa). */
export function temFreteGratis(lines: CartLine[]): boolean {
  return subtotalCents(lines) >= FREE_DELIVERY_FROM_CENTS
}

/** Quanto falta, em centavos, para o frete grátis (0 quando já atingiu). */
export function faltaParaFreteGratis(lines: CartLine[]): number {
  return Math.max(0, FREE_DELIVERY_FROM_CENTS - subtotalCents(lines))
}

/** Pedido mínimo de R$ 20 em itens. */
export function atingiuPedidoMinimo(lines: CartLine[]): boolean {
  return subtotalCents(lines) >= MIN_ORDER_CENTS
}

/** Quanto falta, em centavos, para o pedido mínimo (0 quando já atingiu). */
export function faltaParaPedidoMinimo(lines: CartLine[]): number {
  return Math.max(0, MIN_ORDER_CENTS - subtotalCents(lines))
}
