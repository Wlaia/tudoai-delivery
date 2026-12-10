import { describe, expect, it } from 'vitest'
import { gerarPix, normalizarChavePix } from '@/lib/pix'

describe('chave Pix digitada pela dona', () => {
  it('CNPJ e CPF com pontuação viram só números', () => {
    expect(normalizarChavePix('11.222.333/0001-81')).toBe('11222333000181')
    expect(normalizarChavePix(' 529.982.247-25 ')).toBe('52998224725')
    expect(normalizarChavePix('52998224725')).toBe('52998224725')
  })
  it('celular ganha +55', () => {
    for (const k of ['24999034081', '(24) 99903-4081', '+55 24 99903-4081', '5524999034081'])
      expect(normalizarChavePix(k)).toBe('+5524999034081')
  })
  it('e-mail e chave aleatória ficam como estão', () => {
    expect(normalizarChavePix(' Loja@Exemplo.com ')).toBe('loja@exemplo.com')
    expect(normalizarChavePix('123e4567-e89b-12d3-a456-426614174000')).toBe('123e4567-e89b-12d3-a456-426614174000')
  })
  it('o QR já sai com a chave no formato do banco', () => {
    expect(gerarPix({ chave: '11.222.333/0001-81', nome: 'Loja', cidade: 'Angra' })).toContain('011411222333000181')
  })
})
