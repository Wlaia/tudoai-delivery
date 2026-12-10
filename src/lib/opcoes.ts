// Regras por produto. O banco (0008_opcoes.sql) repete estas contas e é quem manda no preço.
import type { ChoiceGroup, Item, PriceMode, PriceRow, Selection } from '@/types'

type Regras = Partial<Item>

/** Os dois modos em que o cliente informa o número de pessoas. */
export const pedePessoas = (modo?: PriceMode) => modo === 'pessoas' || modo === 'por_pessoa'

const faixasPessoas = (i: Regras): PriceRow[] => [...(i.price_table ?? [])].sort((a, b) => (a.people ?? 0) - (b.people ?? 0))

export function precoUnitario(item: Item, sel: Selection): number | null {
  const base = precoBase(item, sel)
  if (base === null) return null
  // opções que somam valor (ex.: topo de bolo) entram em cada unidade
  const extras = (item.choice_groups ?? []).flatMap((g) => (sel.choices?.[g.name] ?? []).map((o) => g.extras?.[o] ?? 0))
  return Math.round(extras.reduce((s, v) => s + v, base) * 100) / 100
}

function precoBase(item: Item, sel: Selection): number | null {
  if (pedePessoas(item.price_mode)) {
    const p = sel.people
    if (p === undefined || !Number.isInteger(p) || p < (item.min_people ?? 1)) return null
    const faixa = faixasPessoas(item).find((f) => p <= (f.people ?? 0))
    if (!faixa) return null
    // por pessoa: a única linha guarda o valor de cada uma e o máximo
    return item.price_mode === 'por_pessoa' ? Math.round(faixa.price * p * 100) / 100 : faixa.price
  }
  if (item.price_mode === 'tamanho') return item.price_table?.find((f) => f.label === sel.size)?.price ?? null
  return item.price
}

// só para exibir: o nome gravado (e conferido pelo banco) continua inteiro
export function rotuloOpcao(opcao: string) {
  const m = /\s*\((especial,\s*)?valor a consultar\)\s*$/i.exec(opcao)
  return { nome: m ? opcao.slice(0, m.index) : opcao, consultar: !!m, especial: !!m?.[1] }
}

// max_by_size: o limite muda com o tamanho (ex.: kit de 200 lanches deixa escolher mais)
export const tetoEscolhas = (g: ChoiceGroup, qty: number, size?: string) =>
  Math.min((g.max_by_size?.[size ?? ''] ?? g.max) * (g.per_unit ? qty : 1), g.options.length)

export function validarSelecao(item: Item, sel: Selection, qty: number): string | null {
  if (qty < (item.min_qty ?? 1)) return `O mínimo é ${item.min_qty} ${item.unit_label || 'unidades'}.`
  if (pedePessoas(item.price_mode)) {
    const faixas = faixasPessoas(item)
    if (precoUnitario(item, sel) === null) return `Informe de ${item.min_people ?? 1} a ${faixas.at(-1)?.people} pessoas.`
    if (qty !== 1) return 'Para este item a quantidade é 1.'
  }
  if (item.price_mode === 'tamanho' && precoUnitario(item, sel) === null) return 'Escolha o tamanho.'
  const grupos = item.choice_groups ?? []
  if (Object.keys(sel.choices ?? {}).some((n) => !grupos.some((g) => g.name === n))) return 'As opções deste item mudaram.'
  for (const g of grupos) {
    const m = sel.choices?.[g.name] ?? []
    if (m.some((o) => !g.options.includes(o)) || new Set(m).size !== m.length) return `As opções de ${g.name} mudaram.`
    if (m.length < g.min) return `Escolha pelo menos ${g.min} em ${g.name}.`
    const teto = tetoEscolhas(g, qty, sel.size)
    if (m.length > teto) return `Escolha no máximo ${teto} em ${g.name}.`
  }
  return null
}

export function descreverSelecao(item: Item, sel: Selection): string {
  const partes: string[] = []
  if (pedePessoas(item.price_mode) && sel.people) partes.push(`${sel.people} pessoas`)
  if (item.price_mode === 'tamanho' && sel.size) partes.push(`Tamanho: ${sel.size}`)
  for (const g of item.choice_groups ?? []) {
    const marcadas = g.options.filter((o) => sel.choices?.[g.name]?.includes(o))
    if (marcadas.length) partes.push(`${g.name}: ${marcadas.join(', ')}`)
  }
  return partes.join(' · ')
}

/** Identifica a linha do carrinho: mesmo item com outras escolhas é outra linha. */
export function chaveLinha(kind: 'item' | 'package', id: string, sel?: Selection): string {
  const escolhas = Object.entries(sel?.choices ?? {}).filter(([, v]) => v.length).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => [k, [...v].sort()])
  const partes = [sel?.people ?? null, sel?.size ?? null, escolhas]
  return sel && (sel.people || sel.size || escolhas.length) ? `${kind}:${id}:${JSON.stringify(partes)}` : `${kind}:${id}`
}

/** Aceita "4.900,00", "4.900", "4900.50" e "R$ 90". */
export function parsePreco(texto: string): number | null {
  let t = texto.replace(/R\$|\s/g, '')
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.')
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '')
  return /^\d+(\.\d{1,2})?$/.test(t) ? Number(t) : null
}

const repetido = (xs: (string | number)[]) => new Set(xs.map((x) => String(x).trim().toLowerCase())).size !== xs.length

export function validarRegras(item: Regras): string | null {
  const modo = item.price_mode ?? 'fixo'
  const tabela = item.price_table ?? []
  if (modo === 'por_pessoa') {
    const f = tabela[0]
    if (!f || !(f.price > 0) || !Number.isInteger(f.people) || (f.people ?? 0) < 1) return 'Informe o preço por pessoa e o máximo de pessoas.'
    if (!Number.isInteger(item.min_people ?? 1) || (item.min_people ?? 1) < 1) return 'Mínimo de pessoas: use um número inteiro a partir de 1.'
    if ((item.min_people ?? 1) > (f.people ?? 0)) return 'O mínimo de pessoas é maior que o máximo.'
  }
  if (modo !== 'fixo') {
    if (!tabela.length) return 'Preencha pelo menos uma linha da tabela de preços.'
    if (tabela.some((f) => !(f.price >= 0))) return 'Há um preço inválido na tabela.'
  }
  if (modo === 'pessoas') {
    if (tabela.some((f) => !Number.isInteger(f.people) || (f.people ?? 0) < 1)) return 'Informe o número de pessoas em cada linha.'
    if (repetido(tabela.map((f) => f.people ?? 0))) return 'Há duas linhas com o mesmo número de pessoas.'
    if (!Number.isInteger(item.min_people ?? 1) || (item.min_people ?? 1) < 1) return 'Mínimo de pessoas: use um número inteiro a partir de 1.'
    if ((item.min_people ?? 1) > Math.max(...tabela.map((f) => f.people ?? 0))) return 'O mínimo de pessoas é maior que a última faixa.'
  }
  if (modo === 'tamanho') {
    if (tabela.some((f) => !f.label.trim())) return 'Dê um nome a cada tamanho.'
    if (repetido(tabela.map((f) => f.label))) return 'Há dois tamanhos com o mesmo nome.'
  }
  if (!pedePessoas(modo) && (!Number.isInteger(item.min_qty ?? 1) || (item.min_qty ?? 1) < 1 || (item.min_qty ?? 1) > 50)) return 'Quantidade mínima: de 1 a 50.'
  const grupos = item.choice_groups ?? []
  if (repetido(grupos.map((g) => g.name))) return 'Há dois grupos com o mesmo nome.'
  for (const g of grupos) {
    if (!g.name.trim()) return 'Dê um nome a cada grupo de opções.'
    if (!g.options.length) return `Cadastre as opções de ${g.name}.`
    if (repetido(g.options)) return `Há opções repetidas em ${g.name}.`
    if (Object.values(g.extras ?? {}).some((v) => !(v >= 0))) return `Há um valor inválido em ${g.name}. Exemplo: Topo de bolo = 35,00`
    if (!Number.isInteger(g.min) || !Number.isInteger(g.max) || g.min < 0 || g.max < 1 || g.min > g.max || g.min > g.options.length)
      return `Confira o mínimo e o máximo de ${g.name}.`
  }
  return null
}

/** Uma opção por linha; "Topo de bolo = 35,00" soma o valor ao preço. */
export function parseOpcoes(texto: string): { options: string[]; extras: Record<string, number> } {
  const options: string[] = [], extras: Record<string, number> = {}
  for (const linha of texto.split('\n').map((x) => x.trim()).filter(Boolean)) {
    const [nome, ...resto] = linha.split('=')
    options.push(nome.trim())
    if (resto.length) extras[nome.trim()] = parsePreco(resto.join('=')) ?? NaN
  }
  return { options, extras }
}

export const textoOpcoes = (g: ChoiceGroup) =>
  g.options.map((o) => (g.extras?.[o] ? `${o} = ${g.extras[o].toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : o)).join('\n')

/** Ajusta o item antes de gravar: com tabela, o preço da vitrine é o menor valor dela. */
export function prepararRegras<T extends Regras>(item: T): T {
  const modo = item.price_mode ?? 'fixo'
  if (modo === 'fixo') return { ...item, price_table: [], min_people: null }
  if (modo === 'por_pessoa') {
    const [f] = item.price_table ?? []
    return { ...item, price_table: [f], min_people: item.min_people ?? 1, min_qty: 1, unit_label: 'pessoa', price: f.price, price_from: false }
  }
  const tabela = modo === 'pessoas' ? faixasPessoas(item) : [...(item.price_table ?? [])]
  return { ...item, price_table: tabela, min_people: modo === 'pessoas' ? (item.min_people ?? 1) : null, ...(modo === 'pessoas' ? { min_qty: 1 } : {}), price: Math.min(...tabela.map((f) => f.price)), price_from: true }
}
