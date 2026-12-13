import { parsePreco } from './opcoes'
import type { Item, PriceMode } from '@/types'

const arredondar = (n: number) => Math.round(n * 100) / 100

/**
 * Devolve o item com o preço que vale hoje (e o antigo em old_price). O banco repete a conta.
 * Preço fixo usa promo_price; por tamanho ou por pessoas usa promo_percent, sem mexer nos adicionais.
 */
export function aplicarPromocao(item: Item, ligado: boolean, hoje: string): Item {
  if (!ligado || (item.promo_until && item.promo_until < hoje)) return item
  if ((item.price_mode ?? 'fixo') === 'fixo') {
    const novo = item.promo_price
    return novo != null && novo < item.price ? { ...item, price: novo, old_price: item.price } : item
  }
  const pct = item.promo_percent
  if (!pct) return item
  const com = (n: number) => arredondar((n * (100 - pct)) / 100)
  return { ...item, price: com(item.price), old_price: item.price, price_table: item.price_table?.map((f) => ({ ...f, price: com(f.price) })) }
}

export type PromoForm = { promo_price: number | null; promo_percent: number | null; promo_until: string | null }

/** Lê os campos de promoção do cadastro do item. Devolve a mensagem de erro quando não dá para gravar. */
export function lerPromocao(modo: PriceMode, preco: number, precoTxt: string, pctTxt: string, ate: string): PromoForm | string {
  const nada = { promo_price: null, promo_percent: null, promo_until: null }
  if (modo === 'fixo') {
    if (!precoTxt.trim()) return nada
    const novo = parsePreco(precoTxt)
    if (novo === null || novo >= preco) return 'O preço promocional precisa ser menor que o preço.'
    return { ...nada, promo_price: novo, promo_until: ate || null }
  }
  if (!pctTxt.trim()) return nada
  const pct = parsePreco(pctTxt)
  if (pct === null || pct < 1 || pct > 90) return 'Desconto da promoção: de 1 a 90%.'
  return { ...nada, promo_percent: pct, promo_until: ate || null }
}

export interface CupomForm {
  code: string; kind: 'percent' | 'valor'; value: string; min_order: string; valid_until: string; max_uses: string; once_per_customer: boolean
}

/** Lê o cadastro de cupom. Devolve a mensagem de erro quando não dá para gravar. */
export function lerCupom(f: CupomForm) {
  const code = f.code.replace(/\s+/g, '').toUpperCase()
  if (!/^[A-Z0-9]{3,20}$/.test(code)) return 'Código: de 3 a 20 letras ou números, sem acento.'
  const value = parsePreco(f.value)
  if (value === null || value <= 0) return 'Informe o valor do desconto.'
  if (f.kind === 'percent' && value > 100) return 'A porcentagem vai até 100.'
  const min_order = f.min_order.trim() ? parsePreco(f.min_order) : 0
  if (min_order === null) return 'Pedido mínimo inválido.'
  const usos = f.max_uses.trim()
  if (usos && !/^[1-9]\d*$/.test(usos)) return 'Limite de usos: um número inteiro, ou deixe vazio.'
  return { code, kind: f.kind, value, min_order, valid_until: f.valid_until || null, max_uses: usos ? Number(usos) : null, once_per_customer: f.once_per_customer }
}
