import { describe, expect, it } from 'vitest'
import { chaveLinha, descreverSelecao, parseOpcoes, parsePreco, prepararRegras, textoOpcoes, precoUnitario, tetoEscolhas, validarRegras, validarSelecao } from '@/lib/opcoes'
import type { ChoiceGroup, Item } from '@/types'

const base: Item = { id: 'i', category_id: 'c', name: 'X', short_description: '', description: '', includes: [], price: 100,
  price_from: false, stock: 5, photos: [], is_example: false, active: true, sort_order: 0 }
const faixas: [number, number][] = [[30, 4900], [50, 5800], [100, 7800], [150, 9300], [200, 12300], [250, 14400]]
const buffet: Item = { ...base, price_mode: 'pessoas', min_people: 30, price_table: faixas.map(([people, price]) => ({ label: '', people, price })) }
const sabores: ChoiceGroup = { name: 'Sabores', min: 1, max: 4, per_unit: true, options: ['Coxinha', 'Kibe', 'Risole', 'Empada', 'Pastel', 'Bolinha', 'Enrolado', 'Croquete', 'Esfiha'] }
const salgados: Item = { ...base, unit_label: 'cento', choice_groups: [sabores] }
const bolo: Item = { ...base, price_mode: 'tamanho', price_table: [{ label: '1 kg', people: null, price: 90 }, { label: '2 kg', people: null, price: 170 }] }

describe('preço', () => {
  it('vale a primeira faixa que comporta as pessoas', () => {
    for (const [p, v] of [[30, 4900], [31, 5800], [80, 7800], [250, 14400]]) expect(precoUnitario(buffet, { people: p })).toBe(v)
  })
  it('fora da faixa, quebrado ou vazio não tem preço', () => {
    for (const p of [29, 251, 80.5, undefined]) expect(precoUnitario(buffet, { people: p })).toBeNull()
  })
  it('por tamanho usa a linha escolhida; sem regra usa o preço único', () => {
    expect(precoUnitario(bolo, { size: '2 kg' })).toBe(170)
    expect(precoUnitario(bolo, { size: '9 kg' })).toBeNull()
    expect(precoUnitario(base, {})).toBe(100)
  })
})

describe('escolhas', () => {
  it('teto acompanha a quantidade e não passa do que existe', () => {
    expect(tetoEscolhas(sabores, 2)).toBe(8)
    expect(tetoEscolhas({ ...sabores, options: sabores.options.slice(0, 5) }, 2)).toBe(5)
    expect(tetoEscolhas({ ...sabores, per_unit: false }, 3)).toBe(4)
  })
  it('valida', () => {
    expect(validarSelecao(salgados, { choices: {} }, 1)).toMatch(/Sabores/)
    expect(validarSelecao(salgados, { choices: { Sabores: ['Inexistente'] } }, 1)).not.toBeNull()
    expect(validarSelecao(salgados, { choices: { Sabores: sabores.options.slice(0, 5) } }, 1)).not.toBeNull()
    expect(validarSelecao(salgados, { choices: { Sabores: sabores.options.slice(0, 5) } }, 2)).toBeNull()
    expect(validarSelecao({ ...base, min_qty: 3 }, {}, 2)).toMatch(/3/)
    expect(validarSelecao(buffet, { people: 10 }, 1)).toMatch(/30.*250/)
    expect(validarSelecao(buffet, { people: 80 }, 2)).not.toBeNull()
    expect(validarSelecao(bolo, {}, 1)).toMatch(/tamanho/i)
  })
  it('descreve na ordem do cadastro', () => {
    expect(descreverSelecao(salgados, { choices: { Sabores: ['Kibe', 'Coxinha'] } })).toBe('Sabores: Coxinha, Kibe')
    expect(descreverSelecao(buffet, { people: 80 })).toBe('80 pessoas')
    expect(descreverSelecao(bolo, { size: '2 kg' })).toBe('Tamanho: 2 kg')
  })
  it('chave da linha ignora a ordem das marcações', () => {
    expect(chaveLinha('item', 'i', { choices: { Sabores: ['Kibe', 'Coxinha'] } })).toBe(chaveLinha('item', 'i', { choices: { Sabores: ['Coxinha', 'Kibe'] } }))
    expect(chaveLinha('item', 'i', { people: 80 })).not.toBe(chaveLinha('item', 'i', { people: 90 }))
    expect(chaveLinha('item', 'i')).toBe('item:i')
  })
})

describe('cadastro', () => {
  it('lê preço no formato brasileiro', () => {
    expect(parsePreco('4.900,00')).toBe(4900)
    expect(parsePreco('4.900')).toBe(4900)
    expect(parsePreco('4900.50')).toBe(4900.5)
    expect(parsePreco('R$ 90')).toBe(90)
    expect(parsePreco('abc')).toBeNull()
    expect(parsePreco('')).toBeNull()
  })
  it('recusa regras incompletas ou repetidas', () => {
    expect(validarRegras(base)).toBeNull()
    expect(validarRegras(buffet)).toBeNull()
    expect(validarRegras({ price_mode: 'tamanho', price_table: [] })).not.toBeNull()
    expect(validarRegras({ price_mode: 'tamanho', price_table: [bolo.price_table![0], bolo.price_table![0]] })).not.toBeNull()
    expect(validarRegras({ choice_groups: [{ ...sabores, options: ['Kibe', 'Kibe'] }] })).not.toBeNull()
    expect(validarRegras({ choice_groups: [sabores, sabores] })).not.toBeNull()
    expect(validarRegras({ choice_groups: [{ ...sabores, min: 5, max: 4 }] })).not.toBeNull()
  })
})

describe('salvar', () => {
  it('com tabela, o preço do item vira o menor valor "a partir de" e as faixas ficam em ordem', () => {
    const r = prepararRegras({ price: 0, price_mode: 'pessoas', min_people: 30, price_table: [{ label: '', people: 50, price: 5800 }, { label: '', people: 30, price: 4900 }] })
    expect([r.price, r.price_from, r.price_table!.map((f) => f.people)]).toEqual([4900, true, [30, 50]])
  })
  it('com preço único, limpa o que sobrou da tabela', () => {
    const r = prepararRegras({ price: 10, price_mode: 'fixo', min_people: 30, price_table: [{ label: 'a', people: null, price: 1 }] })
    expect([r.price, r.price_table, r.min_people]).toEqual([10, [], null])
  })
})

describe('ajustes da revisão', () => {
  it('buffet por pessoas nunca fica com quantidade mínima que impeça o pedido', () => {
    expect(prepararRegras({ ...buffet, min_qty: 30 }).min_qty).toBe(1)
    expect(validarRegras({ ...buffet, min_qty: 99 })).toBeNull()
  })
  it('avisa qual campo está errado no mínimo de pessoas', () => {
    for (const min_people of [0, -1, 30.5]) expect(validarRegras({ ...buffet, min_people })).toMatch(/Mínimo de pessoas/)
  })
})

describe('opção que soma valor', () => {
  const deco: ChoiceGroup = { name: 'Decoração', min: 0, max: 2, per_unit: false, options: ['Topo de bolo', 'Morangos'], extras: { 'Topo de bolo': 35 } }
  const comDeco: Item = { ...bolo, choice_groups: [deco] }
  it('soma ao preço do tamanho', () => {
    expect(precoUnitario(comDeco, { size: '2 kg', choices: { 'Decoração': ['Topo de bolo', 'Morangos'] } })).toBe(205)
    expect(precoUnitario(comDeco, { size: '2 kg' })).toBe(170)
  })
  it('é lida e escrita como "nome = valor"', () => {
    expect(parseOpcoes('Topo de bolo = R$ 35,00\n Morangos \n')).toEqual({ options: ['Topo de bolo', 'Morangos'], extras: { 'Topo de bolo': 35 } })
    expect(textoOpcoes(deco)).toBe('Topo de bolo = 35,00\nMorangos')
    expect(validarRegras({ choice_groups: [{ ...deco, ...parseOpcoes('Topo = abc') }] })).toMatch(/valor/i)
  })
})
