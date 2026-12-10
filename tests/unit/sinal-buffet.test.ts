import { describe, expect, it } from 'vitest'
import { cartTotals, sinalFixo } from '@/lib/pricing'
import type { CartLine, Catalog } from '@/types'

const cat = { categories: [{ id: 'cb', slug: 'buffet', name: 'BUFFET' }, { id: 'cx', slug: 'brinquedos', name: 'BRINQUEDOS' }],
  items: [{ id: 'b', category_id: 'cb' }, { id: 't', category_id: 'cx' }],
  packages: [{ id: 'p', items: [{ item_id: 'b', qty: 1 }] }], settings: { deposit_buffet: '500' } } as unknown as Catalog
const linha = (kind: 'item' | 'package', id: string, price = 4900): CartLine => ({ kind, id, name: id, price, qty: 1, key: id })

describe('sinal fixo do buffet', () => {
  it('vale quando há buffet no pedido, avulso ou dentro de pacote', () => {
    expect(sinalFixo([linha('item', 'b'), linha('item', 't')], cat)).toBe(500)
    expect(sinalFixo([linha('package', 'p')], cat)).toBe(500)
    expect(sinalFixo([linha('item', 't')], cat)).toBeNull()
    expect(sinalFixo([linha('item', 'b')], { ...cat, settings: {} })).toBe(500)
    expect(sinalFixo([linha('item', 'b')], { ...cat, settings: { deposit_buffet: '0' } })).toBeNull()
  })
  it('substitui o percentual e nunca passa do total', () => {
    expect(cartTotals([linha('item', 'b')], 100, 50, 500).deposit).toBe(500)
    expect(cartTotals([linha('item', 'b', 300)], 0, 50, 500).deposit).toBe(300)
    expect(cartTotals([linha('item', 'b', 300)], 0, 50, null).deposit).toBe(150)
  })
})
