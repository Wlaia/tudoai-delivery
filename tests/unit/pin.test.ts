import { describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ resposta: { data: null as unknown, error: null } }))
vi.mock('@/lib/supabase', () => ({ supabase: { rpc: async () => h.resposta } }))

const { customerHistory, friendlyCustomerError, loginCustomer } = await import('@/lib/customerApi')
const tentar = () => loginCustomer('loja', '24988887777', '0000').then(() => 'entrou', friendlyCustomerError)

describe('erros de login vindos do banco', () => {
  it('PIN errado', async () => {
    h.resposta.data = { error: 'credenciais_invalidas' }
    expect(await tentar()).toBe('Telefone ou PIN incorretos.')
  })
  it('acesso bloqueado', async () => {
    h.resposta.data = { error: 'pin_bloqueado' }
    expect(await tentar()).toMatch(/Muitas tentativas/)
  })
})

describe('sessão do cliente', () => {
  it('sessão vencida vira erro', async () => {
    h.resposta.data = { error: 'sessao_invalida' }
    await expect(customerHistory('loja', 'chave')).rejects.toThrow('sessao_invalida')
  })
})
