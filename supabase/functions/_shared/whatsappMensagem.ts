// Textos das mensagens automáticas. Usado pela função whatsapp-enviar e pela tela de modelos do painel
// (por isso: sem Deno e sem import npm:).
export const TIPOS_AVISO = ['acompanhar', 'em_preparo', 'saiu_entrega', 'entregue', 'recusado', 'cancelado', 'motoboy'] as const
export type TipoAviso = (typeof TIPOS_AVISO)[number]

export const MODELOS_WHATS: Record<string, string> = {
  auto_acompanhar: '*{loja}*\n\n{situacao}\n\nPedido *nº {pedido}*\n\n{resumo}\n\nTotal: *{total}*\n\nObrigado pela preferência, se precisar é só chamar! 😉',
  auto_em_preparo: '{nome}, seu pedido *nº {pedido}* foi aceito e está *EM PREPARO*! 🎉 {previsao}',
  auto_saiu_entrega: '{nome}, seu pedido *nº {pedido}* saiu para entrega! 🛵 Total: {total} ({pagamento}).',
  auto_pronto_retirada: '{nome}, seu pedido *nº {pedido}* está pronto para retirada na {loja}. Total: {total}.',
  auto_entregue: 'Pedido *nº {pedido}* entregue. Obrigado, {nome}! 💛 {loja}',
  auto_recusado: 'Olá, {nome}. Não conseguimos atender seu pedido *nº {pedido}* na {loja}. {motivo}',
  auto_cancelado: 'Olá, {nome}. Seu pedido *nº {pedido}* na {loja} foi cancelado.',
  auto_motoboy: 'Entrega da {loja}: {nome}, {endereco} ({bairro}). Itens: {itens}. Cobrar: {total} ({pagamento}).',
}

/** Troca {variáveis} pelo valor; variável desconhecida ou vazia some sem deixar chaves. */
export function fillTemplate(body: string, vars: Record<string, string | number | undefined>): string {
  return body.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? '')).replace(/ {2,}/g, ' ').trim()
}

/** O que o botão do site escreve, e como a função que recebe reconhece. */
export const mensagemAcompanhar = (codigo: string) => `Quero acompanhar meu pedido nº ${codigo}`
export const codigoDoPedido = (texto: string) => /acompanhar\s+(?:o\s+)?meu\s+pedido\s+n[º°o.]*\s*#?\s*([0-9a-z]{6})\b/i.exec(texto)?.[1]
/** Número conectado da loja, só quando os avisos estão ligados. */
export const numeroParaAcompanhar = (s: Record<string, string | undefined>) => (s.whatsapp_auto === 'on' ? s.whatsapp_conectado ?? '' : '')

export interface DadosPedido {
  cliente: string; loja: string; total: number; link: string; motivo: string
  endereco: string; bairro: string; retirada: boolean; pagamento: string; itens: string; pedido: string; resumo: string; situacao: string; previsao: string
}

export interface DadosResumo {
  itens: { qty: number; name: string; details?: string }[]
  metodo: string; pago: boolean; troco: number; retirada: boolean; taxa: number
  endereco: string; bairro: string; desconto: number
  /** tempo de entrega como a loja configurou, ex.: "30–50 min" */
  tempo: string
  /** nulo antes do aceite: ainda não há horário para prometer */
  aceitoEm: Date | null
}

const METODOS: Record<string, [string, string]> = {
  pix_maquininha: ['📱', 'Pix na maquininha'], credito: ['💳', 'Cartão de crédito'], debito: ['💳', 'Cartão de débito'],
  dinheiro: ['💵', 'Dinheiro'], pix_online: ['📱', 'Pix (QR Code)'],
}
export const nomePagamento = (metodo: string) => (METODOS[metodo] ?? METODOS.pix_maquininha)[1]
const reais = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

/** "30–50 min" vira o horário previsto; outro formato, ou sem aceite, sai como está escrito. */
export function previsao(tempo: string, de: Date | null): string {
  const m = tempo.match(/^\s*(\d+)\s*(?:–|-|a|até)\s*(\d+)\s*min/i)
  if (!m || !de) return tempo
  const hora = (min: string) => new Date(de.getTime() + Number(min) * 60000)
    .toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' })
  return `entre ${hora(m[1])} e ${hora(m[2])}`
}

/** Bloco {resumo}: itens, pagamento, entrega e desconto. */
export function montarResumo(r: DadosResumo): string {
  const [icone, metodo] = METODOS[r.metodo] ?? METODOS.pix_maquininha
  const troco = r.metodo === 'dinheiro' && r.troco > 0 ? ` (troco para *${reais(r.troco)}*)` : ''
  const endereco = r.bairro && !r.endereco.includes(r.bairro) ? `${r.endereco}, ${r.bairro}` : r.endereco
  const entrega = r.retirada ? ['🏪 *Retirada na loja*'] : [
    `🛵 *Entrega* (taxa: *${r.taxa > 0 ? reais(r.taxa) : 'grátis'}*)`, `🏠 ${endereco}`,
    ...(r.tempo ? [`Previsão: ${previsao(r.tempo, r.aceitoEm)}`] : []),
  ]
  return [
    ['*Itens:*', ...r.itens.map((i) => `➡️ ${i.qty}x ${i.name}${i.details ? ` (${i.details})` : ''}`)],
    [r.pago ? '✅ *Já pago*' : `${icone} *${metodo}*${troco}`],
    entrega,
    r.desconto > 0 ? [`🏷️ Desconto: *${reais(r.desconto)}*`] : [],
  ].filter((bloco) => bloco.length).map((bloco) => bloco.join('\n')).join('\n\n')
}

/** Primeira linha da resposta a quem pede para acompanhar. */
export function situacaoDoPedido(status: string, retirada: boolean): string {
  if (status === 'aguardando_sinal') return 'Oba! Seu pedido está *EM PREPARO*! 🎉'
  if (status === 'confirmado') return retirada ? 'Seu pedido está *PRONTO PARA RETIRADA*! 🏪' : 'Seu pedido *SAIU PARA ENTREGA*! 🛵'
  if (status === 'realizado') return 'Seu pedido já foi *ENTREGUE*. 💛'
  if (status === 'recusado') return 'Seu pedido foi *RECUSADO* pela loja.'
  if (status === 'cancelado') return 'Seu pedido foi *CANCELADO*.'
  return '*PEDIDO RECEBIDO*! Aguardando a loja aceitar. 🕐'
}

export function montarMensagem(tipo: TipoAviso, modelos: Record<string, string>, d: DadosPedido): string {
  const chave = tipo === 'saiu_entrega' && d.retirada ? 'auto_pronto_retirada' : `auto_${tipo}`
  return fillTemplate(modelos[chave] ?? MODELOS_WHATS[chave] ?? '', {
    nome: d.cliente.split(' ')[0], loja: d.loja, total: d.total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }),
    link: d.link, motivo: d.motivo, endereco: d.endereco, bairro: d.bairro, pagamento: d.pagamento, itens: d.itens,
    pedido: d.pedido, resumo: d.resumo, situacao: d.situacao, previsao: d.previsao,
  })
}
