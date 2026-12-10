import { describe, expect, it } from 'vitest'
import { validarPacote } from '@/lib/pacote'

const ok = { name: 'Festa', precoTxt: '1.200,00', items: [{ item_id: 'a', qty: 2 }] }

describe('cadastro de pacote', () => {
  it('aceita um pacote completo', () => expect(validarPacote(ok)).toBeNull())
  it('pede nome, preço válido e pelo menos um item', () => {
    expect(validarPacote({ ...ok, name: '  ' })).toBe('Informe o nome.')
    expect(validarPacote({ ...ok, precoTxt: '' })).toBe('Preço inválido. Exemplo: 1.200,00')
    expect(validarPacote({ ...ok, precoTxt: 'abc' })).toBe('Preço inválido. Exemplo: 1.200,00')
    expect(validarPacote({ ...ok, items: [] })).toBe('Escolha pelo menos um item para o pacote.')
    expect(validarPacote({ ...ok, items: [{ item_id: 'a', qty: 0 }] })).toBe('A quantidade de cada item precisa ser 1 ou mais.')
  })
})
