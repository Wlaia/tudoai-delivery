import { describe, expect, it } from 'vitest'
import { buscarCep, formatarEndereco, maskCep, zonaDoEndereco } from '@/lib/cep'

const resp = (corpo: unknown, ok = true) => (async () => ({ ok, json: async () => corpo })) as unknown as typeof fetch

describe('cep', () => {
  it('mascara', () => { expect(maskCep('23954123')).toBe('23954-123'); expect(maskCep('239')).toBe('239') })
  it('busca e formata', async () => {
    const e = await buscarCep('23954-123', resp({ logradouro: 'Rua A', bairro: 'Perequê', localidade: 'Angra dos Reis', uf: 'RJ' }))
    expect(e).not.toBeNull()
    expect(formatarEndereco(e!)).toBe('Rua A, Perequê, Angra dos Reis - RJ')
  })
  it('CEP inexistente ou curto → null', async () => {
    expect(await buscarCep('00000000', resp({ erro: true }))).toBeNull()
    expect(await buscarCep('123', resp({}))).toBeNull()
  })
  it('falha de rede lança', async () => { await expect(buscarCep('23954123', resp({}, false))).rejects.toThrow() })
  it('zona: por bairro, depois por cidade única', () => {
    const z = [{ id: '1', name: 'Parque Mambucaba / Perequê', city: 'Angra dos Reis' }, { id: '2', name: 'Centro', city: 'Angra dos Reis' }, { id: '3', name: 'Centro', city: 'Paraty' }]
    expect(zonaDoEndereco(z, { logradouro: '', bairro: 'Perequê', cidade: 'Angra dos Reis', uf: 'RJ' })?.id).toBe('1')
    expect(zonaDoEndereco(z, { logradouro: '', bairro: 'Parque Mambucaba (Mambucaba)', cidade: 'Angra dos Reis', uf: 'RJ' })?.id).toBe('1')
    expect(zonaDoEndereco(z, { logradouro: '', bairro: 'Outro', cidade: 'Paraty', uf: 'RJ' })?.id).toBe('3')
    expect(zonaDoEndereco(z, { logradouro: '', bairro: 'Outro', cidade: 'Angra dos Reis', uf: 'RJ' })).toBeNull()
  })
})
