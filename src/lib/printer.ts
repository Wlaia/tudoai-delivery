import { brl, dateBR, formatPagamento, onlyDigits } from './format'
import type { AdminBooking } from '@/features/admin/adminApi'

const COLS = 30 // largura segura para 58mm sem quebrar separadores

const ascii = (s: string) =>
  s
    .replace(/[º°]/g, 'o')
    .replace(/[ª]/g, 'a')
    .replace(/\u00A0/g, ' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E]/g, ' ')

const preco = (v: number) => `R$${v.toFixed(2).replace('.', ',')}`

const linhaSep = (c = '-') => c.repeat(COLS)

const par = (esq: string, dir: string) => {
  const e = ascii(esq).trim()
  const d = ascii(dir).trim()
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
    const sub = preco(item.unit_price * item.qty)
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
  linhas.push(par('Itens', preco(b.items_total)))
  if (b.discount) linhas.push(par(`Cupom ${b.coupon_code ?? ''}`, `-${preco(b.discount)}`))
  linhas.push(par('Entrega', b.delivery_fee > 0 ? preco(b.delivery_fee) : 'Gratis'))
  linhas.push(...quebrar(`Pgto: ${formatPagamento(b.payment_method, b.change_for)}`))
  linhas.push(linhaSep('='))
  linhas.push(par('TOTAL', preco(b.total)))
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

  pushStr(`${ESC}@`)
  pushStr(`${ESC}a\x01`)
  pushStr(`${ESC}E\x01`)
  pushStr(`${ascii(empresa.toUpperCase())}\n`)
  pushStr(`PEDIDO #${b.token.slice(0, 8).toUpperCase()}\n`)
  pushStr(`${ESC}E\x00`)
  pushStr(`${ESC}a\x00`)

  for (const l of linhas.slice(2)) {
    if (l.startsWith('TOTAL')) pushStr(`${ESC}E\x01`)
    pushStr(`${l}\n`)
    if (l.startsWith('TOTAL')) pushStr(`${ESC}E\x00`)
  }

  pushStr('\n\n\n\n')
  pushStr(`${GS}V\x00`)

  let bin = ''
  for (const byte of bytes) bin += String.fromCharCode(byte)
  return btoa(bin)
}

export function rawbtHref(b: AdminBooking, empresa = 'TudoAi Delivery'): string {
  return `rawbt:base64,${gerarEscPosBase64(b, empresa)}`
}

const el = (tag: string, cls: string, text?: string) => {
  const node = document.createElement(tag)
  if (cls) node.className = cls
  if (text !== undefined) node.textContent = text
  return node
}

/** Imprime o cupom formatado em HTML 58mm usando a folha de impressão do navegador/celular. */
export function imprimirCupom58mm(b: AdminBooking, empresa = 'TudoAi Delivery'): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return
  let root = document.getElementById('cupom-print-root')
  if (!root) {
    root = document.createElement('div')
    root.id = 'cupom-print-root'
    root.setAttribute('aria-hidden', 'true')
    document.body.appendChild(root)
  }
  root.innerHTML = ''

  const cod = b.token.slice(0, 8).toUpperCase()
  const cab = el('div', 'cp-cab')
  cab.append(el('div', 'cp-emp', empresa.toUpperCase()), el('div', 'cp-cod', `PEDIDO #${cod}`))
  root.appendChild(cab)

  const info = el('div', 'cp-bloco')
  info.append(
    el('div', '', `Data: ${dateBR(b.event_date)} ${b.event_time.slice(0, 5)}`),
    el('div', '', `Cliente: ${b.customers.name}`),
    el('div', '', `WhatsApp: ${onlyDigits(b.customers.whatsapp)}`),
    el('div', 'cp-end', `Entrega: ${b.address}`),
  )
  root.appendChild(info)

  const itensBox = el('div', 'cp-bloco')
  itensBox.appendChild(el('div', 'cp-sub', 'ITENS'))
  for (const item of b.booking_items) {
    const row = el('div', 'cp-row')
    row.append(el('span', 'cp-nome', `${item.qty}x ${item.name}`), el('span', 'cp-val', brl(item.unit_price * item.qty)))
    itensBox.appendChild(row)
    if (item.details) itensBox.appendChild(el('div', 'cp-det', item.details))
  }
  root.appendChild(itensBox)

  if (b.notes.trim()) {
    const obs = el('div', 'cp-bloco')
    obs.appendChild(el('div', '', `OBS: ${b.notes}`))
    root.appendChild(obs)
  }

  const tot = el('div', 'cp-bloco')
  const r1 = el('div', 'cp-row')
  r1.append(el('span', '', 'Itens'), el('span', 'cp-val', brl(b.items_total)))
  const r2 = el('div', 'cp-row')
  r2.append(el('span', '', 'Entrega'), el('span', 'cp-val', b.delivery_fee > 0 ? brl(b.delivery_fee) : 'Grátis'))
  const r3 = el('div', 'cp-row cp-total')
  r3.append(el('span', '', 'TOTAL'), el('span', 'cp-val', brl(b.total)))
  const cupom = el('div', 'cp-row')
  cupom.append(el('span', '', `Cupom ${b.coupon_code ?? ''}`), el('span', 'cp-val', `-${brl(b.discount ?? 0)}`))
  tot.append(r1, ...(b.discount ? [cupom] : []), r2, el('div', 'cp-pgto', `Pagamento: ${formatPagamento(b.payment_method, b.change_for)}`), r3)
  root.appendChild(tot)

  window.print()
}
