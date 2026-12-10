import { slugify } from './categorias'

export interface FiltroItens { busca: string; categoria: string; situacao: 'todos' | 'ativos' | 'inativos' }

/** Busca sem diferenciar acento nem maiúscula; categoria '' = todas. */
export function filtrarItens<T extends { name: string; category_id: string; active: boolean }>(itens: T[], f: FiltroItens): T[] {
  const q = slugify(f.busca)
  return itens.filter((i) =>
    (!q || slugify(i.name).includes(q)) &&
    (!f.categoria || i.category_id === f.categoria) &&
    (f.situacao === 'todos' || i.active === (f.situacao === 'ativos')))
}
