import { describe, expect, it } from 'vitest'
import { aplicarPromocao, lerCupom, lerPromocao } from '@/lib/promocao'
import { precoUnitario } from '@/lib/opcoes'
import type { Item } from '@/types'

const item = (extra: Partial<Item>) => ({ id: 'i', price: 12, price_mode: 'fixo', ...extra }) as Item
const HOJE = '2026-12-13'

describe('preço promocional na vitrine', () => {
  it('item de preço fixo mostra o antigo e o novo', () => {
    expect(aplicarPromocao(item({ promo_price: 9 }), true, HOJE)).toMatchObject({ price: 9, old_price: 12 })
  })

  it('não vale desligado, vencido ou se não for menor que o preço', () => {
    expect(aplicarPromocao(item({ promo_price: 9 }), false, HOJE).price).toBe(12)
    expect(aplicarPromocao(item({ promo_price: 9, promo_until: '2026-12-12' }), true, HOJE).price).toBe(12)
    expect(aplicarPromocao(item({ promo_price: 9, promo_until: HOJE }), true, HOJE).price).toBe(9)
    expect(aplicarPromocao(item({ promo_price: 15 }), true, HOJE)).not.toHaveProperty('old_price', 12)
  })

  it('por tamanho: a porcentagem vale para cada tamanho, não para os adicionais', () => {
    const pizza = aplicarPromocao(item({
      price: 40, price_mode: 'tamanho', promo_percent: 25, price_table: [{ label: 'G', people: null, price: 40 }],
      choice_groups: [{ name: 'Borda', min: 0, max: 1, per_unit: false, options: ['Catupiry'], extras: { Catupiry: 8 } }],
    }), true, HOJE)
    expect(pizza).toMatchObject({ price: 30, old_price: 40 })
    expect(precoUnitario(pizza, { size: 'G', choices: { Borda: ['Catupiry'] } })).toBe(38)
  })

  it('arredonda como o banco: cada pessoa primeiro, depois multiplica', () => {
    const i = aplicarPromocao(item({ price: 9.99, price_mode: 'por_pessoa', promo_percent: 15, min_people: 1, price_table: [{ label: '', people: 50, price: 9.99 }] }), true, HOJE)
    expect(precoUnitario(i, { people: 10 })).toBe(84.9)
  })
})

describe('o que o lojista digita', () => {
  it('promoção: preço menor para item fixo, porcentagem para os outros, vazio tira a promoção', () => {
    expect(lerPromocao('fixo', 12, '9,90', '', '')).toEqual({ promo_price: 9.9, promo_percent: null, promo_until: null })
    expect(lerPromocao('tamanho', 0, '', '25', '2026-12-31')).toEqual({ promo_price: null, promo_percent: 25, promo_until: '2026-12-31' })
    expect(lerPromocao('fixo', 12, '', '', '2026-12-31')).toEqual({ promo_price: null, promo_percent: null, promo_until: null })
    expect(lerPromocao('fixo', 12, '12', '', '')).toMatch(/menor/)
    expect(lerPromocao('pessoas', 0, '', '95', '')).toMatch(/1 a 90/)
  })

  it('cupom: código em maiúsculas sem espaço, percentual até 100', () => {
    const base = { code: ' bemvindo 10 ', kind: 'percent' as const, value: '10', min_order: '', valid_until: '', max_uses: '', once_per_customer: false }
    expect(lerCupom(base)).toEqual({ code: 'BEMVINDO10', kind: 'percent', value: 10, min_order: 0, valid_until: null, max_uses: null, once_per_customer: false })
    expect(lerCupom({ ...base, kind: 'valor', value: '7,50', min_order: '40', max_uses: '100' })).toMatchObject({ value: 7.5, min_order: 40, max_uses: 100 })
    expect(lerCupom({ ...base, value: '150' })).toMatch(/100/)
    expect(lerCupom({ ...base, code: 'A!' })).toMatch(/letras/)
    expect(lerCupom({ ...base, max_uses: '1,5' })).toMatch(/inteiro/)
  })
})
