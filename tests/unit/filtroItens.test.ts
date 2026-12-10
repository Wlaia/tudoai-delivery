import { describe, expect, it } from 'vitest'
import { filtrarItens } from '@/lib/filtroItens'

const itens = [
  { name: 'Algodão doce', category_id: 'a', active: true },
  { name: 'Cama elástica', category_id: 'b', active: false },
]
const base = { busca: '', categoria: '', situacao: 'todos' as const }

describe('filtrarItens', () => {
  it('sem filtro devolve tudo', () => expect(filtrarItens(itens, base)).toHaveLength(2))
  it('busca ignora acento e maiúscula', () => expect(filtrarItens(itens, { ...base, busca: 'ALGODAO' }).map((i) => i.name)).toEqual(['Algodão doce']))
  it('combina categoria e situação', () => {
    expect(filtrarItens(itens, { ...base, categoria: 'b', situacao: 'inativos' })).toHaveLength(1)
    expect(filtrarItens(itens, { ...base, categoria: 'b', situacao: 'ativos' })).toHaveLength(0)
  })
})
