// Textos das mensagens automáticas. Usado pela função whatsapp-enviar e pela tela de modelos do painel
// (por isso: sem Deno e sem import npm:).
export const TIPOS_AVISO = ['pedido_recebido', 'em_preparo', 'saiu_entrega', 'entregue', 'recusado', 'cancelado', 'motoboy'] as const
export type TipoAviso = (typeof TIPOS_AVISO)[number]

export const MODELOS_WHATS: Record<string, string> = {
  auto_pedido_recebido: 'Olá, {nome}! Recebemos seu pedido *nº {pedido}* na {loja}. Total: *{total}*. Assim que for aceito, avisamos por aqui. 😉',
  auto_em_preparo: 'Oba! Seu pedido está *EM PREPARO*! 🎉\n\nPedido *nº {pedido}*\n\n{resumo}\n\nTotal: *{total}*\n\nObrigado pela preferência, se precisar é só chamar! 😉',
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

export interface DadosPedido {
  cliente: string; loja: string; total: number; link: string; motivo: string
  endereco: string; bairro: string; retirada: boolean; pagamento: string; itens: string; pedido: string; resumo: string
}

export interface DadosResumo {
  itens: { qty: number; name: string; details?: string }[]
  metodo: string; pago: boolean; troco: number; retirada: boolean; taxa: number
  endereco: string; bairro: string; desconto: number
  /** tempo de entrega como a loja configurou, ex.: "30–50 min" */
  tempo: string
  aceitoEm: Date
}

const METODOS: Record<string, [string, string]> = {
  pix_maquininha: ['📱', 'Pix na maquininha'], credito: ['💳', 'Cartão de crédito'], debito: ['💳', 'Cartão de débito'],
  dinheiro: ['💵', 'Dinheiro'], pix_online: ['📱', 'Pix (QR Code)'],
}
export const nomePagamento = (metodo: string) => (METODOS[metodo] ?? METODOS.pix_maquininha)[1]
const reais = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

/** "30–50 min" vira o horário previsto; outro formato sai como está escrito. */
function previsao(tempo: string, de: Date): string {
  const m = tempo.match(/^\s*(\d+)\s*(?:–|-|a|até)\s*(\d+)\s*min/i)
  if (!m) return tempo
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

export function montarMensagem(tipo: TipoAviso, modelos: Record<string, string>, d: DadosPedido): string {
  const chave = tipo === 'saiu_entrega' && d.retirada ? 'auto_pronto_retirada' : `auto_${tipo}`
  return fillTemplate(modelos[chave] ?? MODELOS_WHATS[chave] ?? '', {
    nome: d.cliente.split(' ')[0], loja: d.loja, total: d.total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }),
    link: d.link, motivo: d.motivo, endereco: d.endereco, bairro: d.bairro, pagamento: d.pagamento, itens: d.itens,
    pedido: d.pedido, resumo: d.resumo,
  })
}
