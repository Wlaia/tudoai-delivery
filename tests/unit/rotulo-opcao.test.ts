import { describe, expect, it } from 'vitest'
import { rotuloOpcao } from '@/lib/opcoes'

describe('rótulo da opção', () => {
  it('separa o aviso "valor a consultar" do nome', () => {
    expect(rotuloOpcao('Oreo (especial, valor a consultar)')).toEqual({ nome: 'Oreo', consultar: true, especial: true })
    expect(rotuloOpcao('Glitter (valor a consultar)')).toEqual({ nome: 'Glitter', consultar: true, especial: false })
    expect(rotuloOpcao('Joelho (queijo e presunto)')).toEqual({ nome: 'Joelho (queijo e presunto)', consultar: false, especial: false })
  })
})
