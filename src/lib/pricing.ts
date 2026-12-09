import type { CartLine, Pkg } from '@/types'

const cents = (n: number) => Math.round(n * 100) / 100

export function cartTotals(lines: CartLine[], fee: number, depositPercent: number) {
  const items = cents(lines.reduce((s, l) => s + l.price * l.qty, 0))
  const total = cents(items + fee)
  return { items, fee, total, deposit: cents((total * depositPercent) / 100) }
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
