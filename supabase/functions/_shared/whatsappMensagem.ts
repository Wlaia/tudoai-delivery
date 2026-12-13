// Textos das mensagens automáticas. Usado pela função whatsapp-enviar e pela tela de modelos do painel
// (por isso: sem Deno e sem import npm:).
export const TIPOS_AVISO = ['pedido_recebido', 'em_preparo', 'saiu_entrega', 'entregue', 'recusado', 'cancelado', 'motoboy'] as const
export type TipoAviso = (typeof TIPOS_AVISO)[number]

export const MODELOS_WHATS: Record<string, string> = {
  auto_pedido_recebido: 'Olá, {nome}! Recebemos seu pedido na {loja}. Total: {total}. Acompanhe: {link}',
  auto_em_preparo: '{nome}, seu pedido foi aceito e já está em preparo. 👨‍🍳 Acompanhe: {link}',
  auto_saiu_entrega: '{nome}, seu pedido saiu para entrega! 🛵 Total: {total} ({pagamento}).',
  auto_pronto_retirada: '{nome}, seu pedido está pronto para retirada na {loja}. Total: {total}.',
  auto_entregue: 'Pedido entregue. Obrigado, {nome}! 💛 {loja}',
  auto_recusado: 'Olá, {nome}. Não conseguimos atender seu pedido na {loja}. {motivo}',
  auto_cancelado: 'Olá, {nome}. Seu pedido na {loja} foi cancelado. {link}',
  auto_motoboy: 'Entrega da {loja}: {nome}, {endereco} ({bairro}). Itens: {itens}. Cobrar: {total} ({pagamento}).',
}

/** Troca {variáveis} pelo valor; variável desconhecida ou vazia some sem deixar chaves. */
export function fillTemplate(body: string, vars: Record<string, string | number | undefined>): string {
  return body.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? '')).replace(/ {2,}/g, ' ').trim()
}

export interface DadosPedido {
  cliente: string; loja: string; total: number; link: string; motivo: string
  endereco: string; bairro: string; retirada: boolean; pagamento: string; itens: string
}

export function montarMensagem(tipo: TipoAviso, modelos: Record<string, string>, d: DadosPedido): string {
  const chave = tipo === 'saiu_entrega' && d.retirada ? 'auto_pronto_retirada' : `auto_${tipo}`
  return fillTemplate(modelos[chave] ?? MODELOS_WHATS[chave] ?? '', {
    nome: d.cliente.split(' ')[0], loja: d.loja, total: d.total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }),
    link: d.link, motivo: d.motivo, endereco: d.endereco, bairro: d.bairro, pagamento: d.pagamento, itens: d.itens,
  })
}
