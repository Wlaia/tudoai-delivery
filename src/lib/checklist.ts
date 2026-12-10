import { comEscolhas } from './format'
export interface LinhaPedido { name: string; qty: number; package_id: string | null; item_id: string | null; details?: string }
export type ConteudoPacote = Record<string, { name: string; qty: number }[]>

/** Lista do que levar: itens avulsos + o conteúdo dos pacotes, somando repetidos. */
export function montarChecklist(linhas: LinhaPedido[], pacotes: ConteudoPacote): { name: string; qty: number }[] {
  const soma = new Map<string, number>()
  const add = (n: string, q: number) => soma.set(n, (soma.get(n) ?? 0) + q)
  for (const l of linhas) {
    if (l.package_id && pacotes[l.package_id]) for (const c of pacotes[l.package_id]) add(c.name, c.qty * l.qty)
    else add(comEscolhas(l), l.qty)
  }
  return [...soma.entries()].map(([name, qty]) => ({ name, qty })).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
}
