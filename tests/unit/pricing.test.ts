import { describe, expect, it } from 'vitest'
import { atingiuPedidoMinimo, cartTotals, faltaParaFreteGratis, faltaParaPedidoMinimo, itemNeeds, subtotalCents, temFreteGratis, unavailableItems } from '../../src/lib/pricing'
import type { CartLine, Pkg } from '../../src/types'

const pkg: Pkg = { id: 'p1', name: 'Festa', description: '', price: 500, photo: null, featured: true, is_example: true,
  items: [{ item_id: 'a', qty: 1 }, { item_id: 'b', qty: 2 }] }

describe('pricing', () => {
  it('soma itens, taxa e sinal com arredondamento em centavos', () => {
    const lines: CartLine[] = [{ kind: 'item', id: 'a', name: 'A', price: 33.33, qty: 3 }]
    expect(cartTotals(lines, 50, 30)).toEqual({ items: 99.99, fee: 50, total: 149.99, deposit: 45 })
  })
  it('carrinho vazio custa só a taxa', () => expect(cartTotals([], 0, 30).total).toBe(0))
  it('conta item avulso + itens dentro do pacote', () => {
    const lines: CartLine[] = [
      { kind: 'item', id: 'a', name: 'A', price: 1, qty: 1 },
      { kind: 'package', id: 'p1', name: 'Festa', price: 500, qty: 2 },
    ]
    expect(itemNeeds(lines, [pkg])).toEqual({ a: 3, b: 4 })
  })
  it('aponta o que não tem estoque na data', () => {
    expect(unavailableItems({ a: 3, b: 4 }, { a: 5, b: 3 })).toEqual(['b'])
    expect(unavailableItems({ a: 1 }, {})).toEqual(['a'])
  })
  it('frete grátis a partir de R$ 80 em itens', () => {
    const oitenta: CartLine[] = [{ kind: 'item', id: 'a', name: 'A', price: 40, qty: 2 }]
    const cinquenta: CartLine[] = [{ kind: 'item', id: 'a', name: 'A', price: 25, qty: 2 }]
    expect(subtotalCents(oitenta)).toBe(8000)
    expect(temFreteGratis(oitenta)).toBe(true)
    expect(temFreteGratis(cinquenta)).toBe(false)
    expect(faltaParaFreteGratis(cinquenta)).toBe(3000)
    expect(faltaParaFreteGratis(oitenta)).toBe(0)
    expect(faltaParaFreteGratis([])).toBe(8000)
  })
  it('pedido mínimo de R$ 20 em itens', () => {
    const vinte: CartLine[] = [{ kind: 'item', id: 'a', name: 'A', price: 10, qty: 2 }]
    const dez: CartLine[] = [{ kind: 'item', id: 'a', name: 'A', price: 5, qty: 2 }]
    expect(subtotalCents(vinte)).toBe(2000)
    expect(atingiuPedidoMinimo(vinte)).toBe(true)
    expect(atingiuPedidoMinimo(dez)).toBe(false)
    expect(faltaParaPedidoMinimo(dez)).toBe(1000)
    expect(faltaParaPedidoMinimo(vinte)).toBe(0)
    expect(faltaParaPedidoMinimo([])).toBe(2000)
  })
})
