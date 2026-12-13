// Textos das mensagens automáticas do WhatsApp.
import { describe, expect, it } from 'vitest'
import { MODELOS_PADRAO } from '../../src/lib/messages'
import { MODELOS_WHATS, montarMensagem, TIPOS_AVISO, type DadosPedido } from '../../supabase/functions/_shared/whatsappMensagem'

const d: DadosPedido = {
  cliente: 'Maria Souza', loja: 'Loja X', total: 42.5, link: 'https://s/pedido/abc', motivo: '',
  endereco: 'Rua A, 10', bairro: 'Centro', retirada: false, pagamento: 'Dinheiro', itens: '2x Pizza',
}
const msg = (tipo: (typeof TIPOS_AVISO)[number], extra: Partial<DadosPedido> = {}, modelos: Record<string, string> = {}) =>
  montarMensagem(tipo, modelos, { ...d, ...extra }).replace(/ /g, ' ')

describe('montarMensagem', () => {
  it('usa o primeiro nome do cliente', () => {
    expect(msg('pedido_recebido')).toBe('Olá, Maria! Recebemos seu pedido na Loja X. Total: R$ 42,50. Acompanhe: https://s/pedido/abc')
  })
  it('retirada troca saiu_entrega por "pronto para retirada"', () => {
    expect(msg('saiu_entrega')).toContain('saiu para entrega')
    expect(msg('saiu_entrega', { retirada: true })).toBe('Maria, seu pedido está pronto para retirada na Loja X. Total: R$ 42,50.')
  })
  it('modelo editado pela loja vence o padrão', () => {
    expect(msg('entregue', {}, { auto_entregue: 'Valeu, {nome}!' })).toBe('Valeu, Maria!')
  })
  it('motivo vazio não deixa chaves nem espaço sobrando', () => {
    expect(msg('recusado')).toBe('Olá, Maria. Não conseguimos atender seu pedido na Loja X.')
  })
  it('o motoboy vê o que cobrar, ou que já está pago', () => {
    expect(msg('motoboy')).toBe('Entrega da Loja X: Maria, Rua A, 10 (Centro). Itens: 2x Pizza. Cobrar: R$ 42,50 (Dinheiro).')
    expect(msg('motoboy', { pagamento: 'já pago' })).toContain('(já pago)')
  })
  it('todos os tipos têm modelo padrão, também na tela de modelos', () => {
    for (const t of TIPOS_AVISO) expect(MODELOS_WHATS[`auto_${t}`]).toBeTruthy()
    expect(MODELOS_PADRAO).toMatchObject(MODELOS_WHATS)
  })
})
