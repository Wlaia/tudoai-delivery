import { describe, expect, it } from 'vitest'
import { descreverSelecao, precoUnitario, prepararRegras, validarRegras, validarSelecao } from '@/lib/opcoes'
import type { Item } from '@/types'

const fini: Item = { id: 'f', category_id: 'c', name: 'Fini', short_description: '', description: '', includes: [], price: 15, price_from: false, stock: 1, photos: [], active: true,
  price_mode: 'por_pessoa', min_people: 30, price_table: [{ label: '', people: 250, price: 15 }] }

describe('preço por pessoa', () => {
  it('multiplica o valor pelo número de pessoas', () => {
    expect([30, 100, 250].map((p) => precoUnitario(fini, { people: p }))).toEqual([450, 1500, 3750])
    expect(precoUnitario({ ...fini, price_table: [{ label: '', people: 250, price: 12.9 }] }, { people: 33 })).toBe(425.7)
  })
  it('respeita o mínimo e o máximo', () => {
    for (const p of [29, 251, 30.5, undefined]) expect(precoUnitario(fini, { people: p })).toBeNull()
    expect(validarSelecao(fini, { people: 10 }, 1)).toBe('Informe de 30 a 250 pessoas.')
    expect(validarSelecao(fini, { people: 100 }, 2)).toBe('Para este item a quantidade é 1.')
    expect(descreverSelecao(fini, { people: 100 })).toBe('100 pessoas')
  })
  it('no cadastro, a vitrine mostra o valor de uma pessoa', () => {
    const r = prepararRegras({ price: 0, price_mode: 'por_pessoa', min_people: 30, price_table: [{ label: '', people: 250, price: 15 }] })
    expect([r.price, r.price_from, r.unit_label, r.min_people, r.min_qty]).toEqual([15, false, 'pessoa', 30, 1])
    expect(validarRegras({ price_mode: 'por_pessoa', min_people: 30, price_table: [] })).toBe('Informe o preço por pessoa e o máximo de pessoas.')
    expect(validarRegras({ price_mode: 'por_pessoa', min_people: 300, price_table: [{ label: '', people: 250, price: 15 }] })).toBe('O mínimo de pessoas é maior que o máximo.')
    expect(validarRegras({ price_mode: 'por_pessoa', min_people: 30, price_table: [{ label: '', people: 250, price: 15 }] })).toBeNull()
  })
})
