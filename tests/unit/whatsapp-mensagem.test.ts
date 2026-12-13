// Textos das mensagens automáticas do WhatsApp.
import { describe, expect, it } from 'vitest'
import { MODELOS_PADRAO } from '../../src/lib/messages'
import { codigoDoPedido, mensagemAcompanhar, numeroParaAcompanhar, MODELOS_WHATS, montarMensagem, montarResumo, TIPOS_AVISO, type DadosPedido, type DadosResumo } from '../../supabase/functions/_shared/whatsappMensagem'

const d: DadosPedido = {
  cliente: 'Maria Souza', loja: 'Loja X', total: 42.5, link: 'https://s/pedido/abc', motivo: '',
  endereco: 'Rua A, 10', bairro: 'Centro', retirada: false, pagamento: 'Dinheiro', itens: '2x Pizza', pedido: '5F1CCD', situacao: '', previsao: '', resumo: '*Itens:*\n➡️ 2x Pizza',
}
const msg = (tipo: (typeof TIPOS_AVISO)[number], extra: Partial<DadosPedido> = {}, modelos: Record<string, string> = {}) =>
  montarMensagem(tipo, modelos, { ...d, ...extra }).replace(/ /g, ' ')

describe('montarMensagem', () => {
  it('a resposta a quem escreveu traz a loja, a situação, o número, o resumo e o total', () => {
    expect(msg('acompanhar', { situacao: 'Aguardando a loja aceitar.' })).toBe('*Loja X*\n\nAguardando a loja aceitar.\n\nPedido *nº 5F1CCD*\n\n*Itens:*\n➡️ 2x Pizza\n\nTotal: *R$ 42,50*\n\nObrigado pela preferência, se precisar é só chamar! 😉')
  })
  it('retirada troca saiu_entrega por "pronto para retirada"', () => {
    expect(msg('saiu_entrega')).toContain('saiu para entrega')
    expect(msg('saiu_entrega', { retirada: true })).toBe('Maria, seu pedido *nº 5F1CCD* está pronto para retirada na Loja X. Total: R$ 42,50.')
  })
  it('modelo editado pela loja vence o padrão', () => {
    expect(msg('entregue', {}, { auto_entregue: 'Valeu, {nome}!' })).toBe('Valeu, Maria!')
  })
  it('motivo vazio não deixa chaves nem espaço sobrando', () => {
    expect(msg('recusado')).toBe('Olá, Maria. Não conseguimos atender seu pedido *nº 5F1CCD* na Loja X.')
  })
  it('o motoboy vê o que cobrar, ou que já está pago', () => {
    expect(msg('motoboy')).toBe('Entrega da Loja X: Maria, Rua A, 10 (Centro). Itens: 2x Pizza. Cobrar: R$ 42,50 (Dinheiro).')
    expect(msg('motoboy', { pagamento: 'já pago' })).toContain('(já pago)')
  })
  it('o aceite é curto, com a previsão; sem previsão não sobra espaço', () => {
    expect(msg('em_preparo', { previsao: 'Previsão: entre 20:42 e 21:02' })).toBe('Maria, seu pedido *nº 5F1CCD* foi aceito e está *EM PREPARO*! 🎉 Previsão: entre 20:42 e 21:02')
    expect(msg('em_preparo')).toBe('Maria, seu pedido *nº 5F1CCD* foi aceito e está *EM PREPARO*! 🎉')
  })
  it('nenhuma mensagem automática leva link', () => {
    for (const t of TIPOS_AVISO) expect(msg(t)).not.toContain('http')
  })
  it('todos os tipos têm modelo padrão, também na tela de modelos', () => {
    for (const t of TIPOS_AVISO) expect(MODELOS_WHATS[`auto_${t}`]).toBeTruthy()
    expect(MODELOS_PADRAO).toMatchObject(MODELOS_WHATS)
  })
})

const r: DadosResumo = {
  itens: [{ qty: 1, name: 'Pizza', details: 'Grande' }, { qty: 2, name: 'Refrigerante 2L' }],
  metodo: 'dinheiro', pago: false, troco: 100, retirada: false, taxa: 5, endereco: 'Rua das Flores, 28', bairro: 'Centro',
  desconto: 1.36, tempo: '30–50 min', aceitoEm: new Date('2026-12-13T23:12:00Z'), // 20:12 em Brasília
}
const resumo = (extra: Partial<DadosResumo> = {}) => montarResumo({ ...r, ...extra }).replace(/\u00a0/g, ' ')

describe('montarResumo', () => {
  it('lista itens, pagamento com troco, entrega, previsão e desconto', () => {
    expect(resumo()).toBe([
      '*Itens:*', '➡️ 1x Pizza (Grande)', '➡️ 2x Refrigerante 2L', '',
      '💵 *Dinheiro* (troco para *R$ 100,00*)', '',
      '🛵 *Entrega* (taxa: *R$ 5,00*)', '🏠 Rua das Flores, 28, Centro', 'Previsão: entre 20:42 e 21:02', '',
      '🏷️ Desconto: *R$ 1,36*',
    ].join('\n'))
  })
  it('retirada não mostra taxa, endereço nem previsão; sem desconto a linha some', () => {
    const t = resumo({ retirada: true, desconto: 0, metodo: 'credito', troco: 0 })
    expect(t).toContain('🏪 *Retirada na loja*')
    expect(t).toContain('💳 *Cartão de crédito*')
    for (const s of ['taxa', '🏠', 'Previsão', 'Desconto', 'troco']) expect(t).not.toContain(s)
    expect(t.endsWith('\n')).toBe(false)
  })
  it('taxa zero vira grátis, pago vira "Já pago" e bairro repetido não duplica', () => {
    const t = resumo({ taxa: 0, pago: true, endereco: 'Rua A, 1 - Centro' })
    expect(t).toContain('(taxa: *grátis*)')
    expect(t).toContain('✅ *Já pago*')
    expect(t).toContain('🏠 Rua A, 1 - Centro\n')
  })
  it('antes do aceite a previsão é o tempo da loja, sem horário', () => {
    expect(resumo({ aceitoEm: null })).toContain('Previsão: 30–50 min')
  })
  it('tempo que não é faixa em minutos sai como a loja escreveu', () => {
    expect(resumo({ tempo: '1h a 2h' })).toContain('Previsão: 1h a 2h')
    expect(resumo({ tempo: '40 a 60 minutos' })).toContain('entre 20:52 e 21:12')
  })
})

describe('mensagem de acompanhamento', () => {
  it('o texto do botão do site é reconhecido por quem recebe', () => {
    expect(codigoDoPedido(mensagemAcompanhar('5F1CCD'))).toBe('5F1CCD')
    expect(codigoDoPedido('Sobre o meu pedido nº 5F1CCD')).toBeUndefined()
  })
  it('o botão só aparece com o aviso ligado e um número conectado', () => {
    expect(numeroParaAcompanhar({ whatsapp_auto: 'on', whatsapp_conectado: '5524999990000' })).toBe('5524999990000')
    expect(numeroParaAcompanhar({ whatsapp_auto: 'off', whatsapp_conectado: '5524999990000' })).toBe('')
    expect(numeroParaAcompanhar({ whatsapp_auto: 'on' })).toBe('')
  })
})
