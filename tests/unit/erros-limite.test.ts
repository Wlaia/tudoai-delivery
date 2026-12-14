import { describe, expect, it } from 'vitest'
import { friendlyError } from '@/lib/api'

describe('mensagens dos limites de pedido', () => {
  it.each([['muitos_pedidos'], ['http_429']])('%s pede para aguardar', (codigo) => {
    expect(friendlyError(new Error(codigo))).toMatch(/Muitos pedidos seguidos/)
  })
  it('pedido_grande pede para dividir', () => {
    expect(friendlyError(new Error('pedido_grande'))).toMatch(/Divida em dois/)
  })
})
