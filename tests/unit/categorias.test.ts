import { describe, expect, it } from 'vitest'
import { mover, slugify, slugLivre } from '@/lib/categorias'

describe('categorias', () => {
  it('slug sem acento nem símbolos', () => {
    expect(slugify('Doces & Bolos')).toBe('doces-bolos')
    expect(slugify('  Futebol de sabão! ')).toBe('futebol-de-sabao')
    expect(slugify('???')).toBe('')
  })
  it('slug livre evita repetição', () => {
    expect(slugLivre('Buffet', ['brinquedos'])).toBe('buffet')
    expect(slugLivre('Buffet', ['buffet'])).toBe('buffet-2')
    expect(slugLivre('Buffet', ['buffet', 'buffet-2'])).toBe('buffet-3')
    expect(slugLivre('???', [])).toBe('categoria')
  })
  it('mover reordena sem mutar', () => {
    const a = ['a', 'b', 'c']
    expect(mover(a, 0, 2)).toEqual(['b', 'c', 'a'])
    expect(a).toEqual(['a', 'b', 'c'])
    expect(mover(a, 1, 1)).toBe(a)
    expect(mover(a, 0, -1)).toBe(a)
  })
})
