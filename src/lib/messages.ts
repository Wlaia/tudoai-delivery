import { brl, dateBR } from './format'

export const MODELOS_PADRAO: Record<string, string> = {
  confirmacao: 'Olá, {nome}! Seu pedido para {data} foi aceito. Total: {total}.',
  pedido_sinal: 'Olá, {nome}! Aceitamos seu pedido para {data} 🎉 Para garantir a data, pague o sinal de {sinal}. Pix: {pix}. Acompanhe: {link}',
  recusa: 'Olá, {nome}! Infelizmente não conseguimos atender {data}. {motivo}',
  pedido_total: 'Olá, {nome}! Aceitamos seu pedido para {data} 🎉 Como a festa é logo, o pagamento é do valor total: {total}. Pix: {pix}. Acompanhe: {link}',
  saldo: 'Oi, {nome}! Sua festa é em {data}. Falta o saldo de {saldo}. Pix: {pix}.',
  lembrete: 'Oi, {nome}! Lembrando da sua festa em {data}. Tudo certo?',
  agradecimento: 'Obrigada, {nome}! Foi um prazer fazer parte da sua festa. Conta pra gente como foi e manda uma foto!',
}

/** Troca {variáveis} pelo valor; variável desconhecida ou vazia some sem deixar chaves. */
export function fillTemplate(body: string, vars: Record<string, string | number | undefined>): string {
  return body.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? '')).replace(/ {2,}/g, ' ').trim()
}

export const varsDoPedido = (b: { customer: string; date: string; total: number; deposit: number; pix?: string | null; link?: string; reason?: string | null }) => ({
  nome: b.customer.split(' ')[0], data: dateBR(b.date), total: brl(b.total), sinal: brl(b.deposit), saldo: brl(b.total - b.deposit),
  pix: b.pix || 'enviamos a chave pelo WhatsApp', link: b.link ?? '', motivo: b.reason ?? '',
})
