import { brl, dateBR, formatPagamento, onlyDigits } from './format'
import type { AdminBooking } from '@/features/admin/adminApi'

const COLS = 32 // largura padrão de bobina 58mm (MobilePrinter / POS-58)

const ascii = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E]/g, ' ')

const linhaSep = (c = '-') => c.repeat(COLS)

const par = (esq: string, dir: string) => {
  const e = ascii(esq)
  const d = ascii(dir)
  const esp = Math.max(1, COLS - e.length - d.length)
  return `${e}${' '.repeat(esp)}${d}`
}

const quebrar = (texto: string): string[] => {
  const limpo = ascii(texto).trim()
  if (!limpo) return []
  const out: string[] = []
  let rest = limpo
  while (rest.length > COLS) {
    let corte = rest.lastIndexOf(' ', COLS)
    if (corte <= 0) corte = COLS
    out.push(rest.slice(0, corte).trim())
    rest = rest.slice(corte).trim()
  }
  if (rest) out.push(rest)
  return out
}

export function montarLinhasCupom(b: AdminBooking, empresa = 'TudoAi Delivery'): string[] {
  const cod = b.token.slice(0, 8).toUpperCase()
  const linhas: string[] = [
    ...quebrar(empresa.toUpperCase()),
    `PEDIDO #${cod}`,
    linhaSep('='),
    `Data: ${dateBR(b.event_date)} ${b.event_time.slice(0, 5)}`,
    ...quebrar(`Cliente: ${b.customers.name}`),
    `WhatsApp: ${onlyDigits(b.customers.whatsapp)}`,
    ...quebrar(`Entrega: ${b.address}`),
    linhaSep('-'),
    'ITENS:',
  ]

  for (const item of b.booking_items) {
    const sub = brl(item.unit_price * item.qty)
    const nome = `${item.qty}x ${item.name}`
    if (ascii(nome).length + sub.length + 1 <= COLS) {
      linhas.push(par(nome, sub))
    } else {
      linhas.push(...quebrar(nome))
      linhas.push(par('', sub))
    }
    if (item.details) {
      for (const d of quebrar(`  ${item.details}`)) linhas.push(d)
    }
  }

  if (b.notes.trim()) {
    linhas.push(linhaSep('-'))
    linhas.push(...quebrar(`OBS: ${b.notes}`))
  }

  linhas.push(linhaSep('-'))
  linhas.push(par('Itens', brl(b.items_total)))
  linhas.push(par('Entrega', b.delivery_fee > 0 ? brl(b.delivery_fee) : 'Gratis'))
  linhas.push(...quebrar(`Pagamento: ${formatPagamento(b.payment_method, b.change_for)}`))
  linhas.push(linhaSep('='))
  linhas.push(par('TOTAL', brl(b.total)))
  linhas.push(linhaSep('='))
  return linhas
}

/** Gera payload ESC/POS em Base64 para envio direto via RawBT (Android) ou Bluetooth SPP. */
export function gerarEscPosBase64(b: AdminBooking, empresa = 'TudoAi Delivery'): string {
  const linhas = montarLinhasCupom(b, empresa)
  const ESC = '\x1B'
  const GS = '\x1D'
  const bytes: number[] = []
  const pushStr = (s: string) => {
    for (let i = 0; i < s.length; i++) bytes.push(s.charCodeAt(i) & 0xff)
  }

  pushStr(`${ESC}@`) // Inicializa impressora
  pushStr(`${ESC}a\x01`) // Centraliza cabeçalho
  pushStr(`${ESC}E\x01`) // Negrito ON
  pushStr(`${ascii(empresa.toUpperCase())}\n`)
  pushStr(`PEDIDO #${b.token.slice(0, 8).toUpperCase()}\n`)
  pushStr(`${ESC}E\x00`) // Negrito OFF
  pushStr(`${ESC}a\x00`) // Alinha à esquerda

  for (const l of linhas.slice(2)) {
    if (l.startsWith('TOTAL')) pushStr(`${ESC}E\x01`)
    pushStr(`${l}\n`)
    if (l.startsWith('TOTAL')) pushStr(`${ESC}E\x00`)
  }

  pushStr('\n\n\n\n') // Avança papel para destaque no serrilhado
  pushStr(`${GS}V\x00`) // Corte (ignorado em impressoras sem guilhotina)

  let bin = ''
  for (const byte of bytes) bin += String.fromCharCode(byte)
  return btoa(bin)
}

export function rawbtHref(b: AdminBooking, empresa = 'TudoAi Delivery'): string {
  return `rawbt:base64,${gerarEscPosBase64(b, empresa)}`
}

/** Imprime o cupom formatado em 58mm usando a folha de impressão do navegador/celular. */
export function imprimirCupom58mm(b: AdminBooking, empresa = 'TudoAi Delivery'): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return
  let root = document.getElementById('cupom-print-root')
  if (!root) {
    root = document.createElement('div')
    root.id = 'cupom-print-root'
    root.setAttribute('aria-hidden', 'true')
    document.body.appendChild(root)
  }
  const linhas = montarLinhasCupom(b, empresa)
  root.innerHTML = ''
  const pre = document.createElement('pre')
  pre.textContent = linhas.join('\n')
  root.appendChild(pre)
  window.print()
}
