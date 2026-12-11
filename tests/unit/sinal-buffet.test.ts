import { describe, expect, it } from 'vitest'
import { cartTotals, sinalBuffet } from '@/lib/pricing'
import type { CartLine, Catalog } from '@/types'

const cat = { categories: [{ id: 'cb', slug: 'buffet', name: 'BUFFET' }, { id: 'cx', slug: 'brinquedos', name: 'BRINQUEDOS' }],
  items: [{ id: 'b', category_id: 'cb' }, { id: 't', category_id: 'cx' }],
  packages: [{ id: 'p', items: [{ item_id: 'b', qty: 1 }] }], settings: { deposit_buffet: '500' } } as unknown as Catalog
const linha = (kind: 'item' | 'package', id: string, price: number): CartLine => ({ kind, id, name: id, price, qty: 1, key: id })

describe('sinal do buffet', () => {
  it('é R$ 500 pelo buffet mais o percentual do resto (sem contar o taxa de entrega)', () => {
    expect(sinalBuffet([linha('item', 'b', 4900)], cat, 50)).toBe(500)
    expect(sinalBuffet([linha('item', 'b', 4900), linha('item', 't', 300)], cat, 50)).toBe(650)
    expect(sinalBuffet([linha('package', 'p', 4900), linha('item', 't', 300)], cat, 30)).toBe(590)
    expect(sinalBuffet([linha('item', 'b', 300), linha('item', 't', 100)], cat, 50)).toBe(350)
  })
  it('sem buffet, ou desligado, vale o percentual de sempre', () => {
    expect(sinalBuffet([linha('item', 't', 300)], cat, 50)).toBeNull()
    expect(sinalBuffet([linha('item', 'b', 4900)], { ...cat, settings: {} }, 50)).toBe(500)
    expect(sinalBuffet([linha('item', 'b', 4900)], { ...cat, settings: { deposit_buffet: '0' } }, 50)).toBeNull()
    expect(cartTotals([linha('item', 't', 300)], 0, 50, null).deposit).toBe(150)
    expect(cartTotals([linha('item', 'b', 4900)], 100, 50, 500).deposit).toBe(500)
  })
})
