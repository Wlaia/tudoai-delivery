import { describe, expect, it } from 'vitest'
import { esquecerPedido, guardarPedido, listarPedidos } from '@/lib/meusPedidos'

const armazem = () => { const m: Record<string, string> = {}; return { getItem: (k: string) => m[k] ?? null, setItem: (k: string, v: string) => { m[k] = v } } }

describe('meus pedidos neste aparelho', () => {
  it('guarda, lista o mais novo primeiro e não duplica', () => {
    const s = armazem()
    guardarPedido('a', '2026-12-25', s, 1); guardarPedido('b', '2026-12-26', s, 2); guardarPedido('a', '2026-12-25', s, 3)
    expect(listarPedidos(s).map((p) => p.token)).toEqual(['a', 'b'])
  })
  it('esquece um pedido', () => {
    const s = armazem(); guardarPedido('a', 'x', s); guardarPedido('b', 'x', s); esquecerPedido('a', s)
    expect(listarPedidos(s).map((p) => p.token)).toEqual(['b'])
  })
  it('limita a 10 e tolera lixo / sem armazenamento', () => {
    const s = armazem(); for (let i = 0; i < 15; i++) guardarPedido(`t${i}`, 'x', s)
    expect(listarPedidos(s)).toHaveLength(10)
    s.setItem('bmq-meus-pedidos', '{quebrado')
    expect(listarPedidos(s)).toEqual([])
    expect(listarPedidos(null)).toEqual([])
    expect(() => guardarPedido('z', 'x', null)).not.toThrow()
  })
})
