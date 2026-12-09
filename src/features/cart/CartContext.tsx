import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { CartLine } from '@/types'

interface Cart {
  lines: CartLine[]; count: number
  add: (l: Omit<CartLine, 'qty'>, qty?: number) => void
  setQty: (kind: CartLine['kind'], id: string, qty: number) => void
  remove: (kind: CartLine['kind'], id: string) => void
  clear: () => void
}
const Ctx = createContext<Cart | null>(null)
const KEY = 'bmq-carrinho'

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>(() => {
    try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') } catch { return [] }
  })
  useEffect(() => localStorage.setItem(KEY, JSON.stringify(lines)), [lines])

  const add = useCallback<Cart['add']>((l, qty = 1) => setLines((cur) => {
    const ex = cur.find((c) => c.kind === l.kind && c.id === l.id)
    return ex ? cur.map((c) => (c === ex ? { ...c, qty: Math.min(50, c.qty + qty) } : c)) : [...cur, { ...l, qty }]
  }), [])
  const setQty = useCallback<Cart['setQty']>((kind, id, qty) =>
    setLines((cur) => cur.map((c) => (c.kind === kind && c.id === id ? { ...c, qty: Math.max(1, Math.min(50, qty)) } : c))), [])
  const remove = useCallback<Cart['remove']>((kind, id) => setLines((cur) => cur.filter((c) => !(c.kind === kind && c.id === id))), [])
  const clear = useCallback(() => setLines([]), [])

  const value = useMemo(() => ({ lines, count: lines.reduce((s, l) => s + l.qty, 0), add, setQty, remove, clear }),
    [lines, add, setQty, remove, clear])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
export const useCart = () => { const c = useContext(Ctx); if (!c) throw new Error('CartProvider ausente'); return c }
