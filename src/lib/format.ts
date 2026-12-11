export const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

/** '2026-12-25' -> '25/12/2026' (sem passar por Date, para não sofrer com fuso) */
export const dateBR = (iso: string) => iso.split('-').reverse().join('/')

export const onlyDigits = (s: string) => s.replace(/\D/g, '')

/** Celular/fixo brasileiro com DDD, com ou sem 55 (mesma regra do banco). */
export const isValidWhatsapp = (s: string) => /^(55)?[1-9][0-9]9?[0-9]{8}$/.test(onlyDigits(s))

export const toWaNumber = (s: string) => {
  const d = onlyDigits(s)
  return d.startsWith('55') && d.length >= 12 ? d : `55${d}`
}

/** Data de hoje no fuso local, 'YYYY-MM-DD' */
export const todayISO = (now = new Date()) =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`

export const tomorrowISO = (now = new Date()) => {
  const d = new Date(now); d.setDate(d.getDate() + 1); return todayISO(d)
}

/** Reservas só para amanhã em diante (igual ao banco: data > hoje). */
export const isFutureDate = (iso: string, now = new Date()) => /^\d{4}-\d{2}-\d{2}$/.test(iso) && iso > todayISO(now)

export const waLink = (number: string, text: string) =>
  `https://wa.me/${toWaNumber(number)}?text=${encodeURIComponent(text)}`

/** Nome do item com as escolhas do cliente, quando houver. */
export const comEscolhas = (i: { name: string; details?: string }) => (i.details ? `${i.name} (${i.details})` : i.name)

export const PAYMENT_LABELS: Record<string, string> = {
  pix_maquininha: 'Pix na maquininha',
  credito: 'Cartão de crédito',
  debito: 'Cartão de débito',
  dinheiro: 'Dinheiro',
  pix_online: 'Pix (QR Code)',
}

export const formatPagamento = (method?: string | null, changeFor?: number | null) => {
  const label = PAYMENT_LABELS[method ?? 'pix_maquininha'] ?? 'Pix na maquininha'
  if (method === 'dinheiro' && changeFor && changeFor > 0) return `${label} (troco para ${brl(changeFor)})`
  if (method === 'dinheiro') return `${label} (sem troco)`
  return label
}
