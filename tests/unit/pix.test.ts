import { describe, expect, it } from 'vitest'
import { crc16, gerarPix, limpar } from '../../src/lib/pix'

/** Lê o BR Code como TLV (campo de 2 dígitos + tamanho de 2 dígitos + valor). */
const ler = (s: string) => {
  const m: Record<string, string> = {}
  for (let i = 0; i < s.length; ) { const l = Number(s.slice(i + 2, i + 4)); m[s.slice(i, i + 2)] = s.slice(i + 4, i + 4 + l); i += 4 + l }
  return m
}

describe('pix', () => {
  it('CRC16-CCITT bate com o vetor padrão', () => expect(crc16('123456789')).toBe('29B1'))
  it('gera payload válido: CRC confere e campos estão certos', () => {
    const p = gerarPix({ chave: 'chave@pix.com', nome: 'Bem Me Quer Festas', cidade: 'Angra dos Reis', valor: 45, txid: 'abc123' })
    expect(p.startsWith('000201')).toBe(true)
    expect(p.slice(-4)).toBe(crc16(p.slice(0, -4)))
    const c = ler(p)
    expect(c['53']).toBe('986'); expect(c['54']).toBe('45.00'); expect(c['58']).toBe('BR')
    expect(c['59']).toBe('BEM ME QUER FESTAS'); expect(c['60']).toBe('ANGRA DOS REIS')
    expect(ler(c['26'])['00']).toBe('br.gov.bcb.pix'); expect(ler(c['26'])['01']).toBe('chave@pix.com')
    expect(ler(c['62'])['05']).toBe('ABC123')
  })
  it('sem valor omite o campo 54 e usa txid ***', () => {
    const c = ler(gerarPix({ chave: '24999034081', nome: 'X', cidade: 'Y' }))
    expect(c['54']).toBeUndefined(); expect(ler(c['62'])['05']).toBe('***')
  })
  it('limpa acentos e corta nome longo', () => {
    expect(limpar('Ação & Festa Ótima', 25)).toBe('ACAO  FESTA OTIMA')
    expect(limpar('a'.repeat(40), 25)).toHaveLength(25)
  })
  it('recusa chave vazia', () => expect(() => gerarPix({ chave: ' ', nome: 'a', cidade: 'b' })).toThrow())
})
