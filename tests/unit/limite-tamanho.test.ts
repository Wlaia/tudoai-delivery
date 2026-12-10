import { describe, expect, it } from 'vitest'
import { tetoEscolhas, validarSelecao } from '@/lib/opcoes'
import type { Item } from '@/types'

const opcoes = ['a', 'b', 'c', 'd', 'e', 'f', 'g']
const grupo = { name: 'Opções', min: 1, max: 4, per_unit: true, options: opcoes, max_by_size: { '200 lanches': 6, '300 lanches': 7 } }
const kit: Item = { id: 'k', category_id: 'c', name: 'Kit', short_description: '', description: '', includes: [], price: 490, price_from: true, stock: 5, photos: [], active: true,
  price_mode: 'tamanho', price_table: [['100 lanches', 490], ['200 lanches', 750], ['300 lanches', 950]].map(([label, price]) => ({ label: String(label), people: null, price: Number(price) })), choice_groups: [grupo] }

describe('limite de opções por tamanho', () => {
  it('muda com o tamanho escolhido', () => {
    expect(['100 lanches', '200 lanches', '300 lanches'].map((s) => tetoEscolhas(grupo, 1, s))).toEqual([4, 6, 7])
    expect(tetoEscolhas(grupo, 1)).toBe(4)
  })
  it('recusa o que passa do limite daquele tamanho', () => {
    const sel = (size: string, n: number) => ({ size, choices: { Opções: opcoes.slice(0, n) } })
    expect(validarSelecao(kit, sel('100 lanches', 5), 1)).toBe('Escolha no máximo 4 em Opções.')
    expect(validarSelecao(kit, sel('200 lanches', 6), 1)).toBeNull()
    expect(validarSelecao(kit, sel('300 lanches', 7), 1)).toBeNull()
  })
})
