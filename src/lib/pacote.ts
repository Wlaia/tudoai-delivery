import { parsePreco } from './opcoes'

export function validarPacote(p: { name: string; precoTxt: string; items: { item_id: string; qty: number }[] }): string | null {
  if (!p.name.trim()) return 'Informe o nome.'
  if (!p.precoTxt.trim() || parsePreco(p.precoTxt) === null) return 'Preço inválido. Exemplo: 1.200,00'
  if (!p.items.length) return 'Escolha pelo menos um item para o pacote.'
  if (p.items.some((i) => !Number.isInteger(i.qty) || i.qty < 1)) return 'A quantidade de cada item precisa ser 1 ou mais.'
  return null
}
