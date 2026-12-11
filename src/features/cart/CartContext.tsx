import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useStore } from '@/features/store/StoreContext'
import { chaveLinha } from '@/lib/opcoes'
import type { CartLine } from '@/types'

interface Cart {
  lines: CartLine[]; count: number
  add: (l: Omit<CartLine, 'qty' | 'key'>, qty?: number) => void
  setQty: (key: string, qty: number) => void
  remove: (key: string) => void
  clear: () => void
}
const Ctx = createContext<Cart | null>(null)
const keyFor = (slug: string) => `tudoai-carrinho-${slug}`

const loadCart = (key: string): CartLine[] => {
  try { return (JSON.parse(localStorage.getItem(key) ?? '[]') as CartLine[]).map((l) => ({ ...l, key: l.key ?? chaveLinha(l.kind, l.id, l.sel) })) } catch { return [] }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { store } = useStore()
  const storageKey = keyFor(store?.slug ?? 'tudoai')
  const [lines, setLines] = useState<CartLine[]>(() => loadCart(storageKey))
  useEffect(() => { setLines(loadCart(storageKey)) }, [storageKey])
  useEffect(() => localStorage.setItem(storageKey, JSON.stringify(lines)), [storageKey, lines])

  const add = useCallback<Cart['add']>((l, qty = 1) => setLines((cur) => {
    const key = chaveLinha(l.kind, l.id, l.sel)
    const ex = cur.find((c) => c.key === key)
    // preço por pessoas é sempre quantidade 1
    return ex ? cur.map((c) => (c === ex ? { ...c, ...l, qty: l.sel?.people ? 1 : Math.min(50, c.qty + qty) } : c)) : [...cur, { ...l, key, qty }]
  }), [])
  const setQty = useCallback<Cart['setQty']>((key, qty) =>
    setLines((cur) => cur.map((c) => (c.key === key ? { ...c, qty: Math.max(1, Math.min(50, qty)) } : c))), [])
  const remove = useCallback<Cart['remove']>((key) => setLines((cur) => cur.filter((c) => c.key !== key)), [])
  const clear = useCallback(() => setLines([]), [])

  const value = useMemo(() => ({ lines, count: lines.reduce((s, l) => s + l.qty, 0), add, setQty, remove, clear }),
    [lines, add, setQty, remove, clear])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
export const useCart = () => { const c = useContext(Ctx); if (!c) throw new Error('CartProvider ausente'); return c }
