/** Pix "copia e cola" estático (BR Code, padrão EMV do Banco Central), gerado 100% no navegador. */

const tlv = (id: string, value: string) => `${id}${String(value.length).padStart(2, '0')}${value}`

/** CRC16-CCITT-FALSE (poly 0x1021, init 0xFFFF), 4 hex maiúsculos. */
export function crc16(s: string): string {
  let crc = 0xffff
  for (let i = 0; i < s.length; i++) {
    crc ^= s.charCodeAt(i) << 8
    for (let b = 0; b < 8; b++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff
  }
  return crc.toString(16).toUpperCase().padStart(4, '0')
}

/** Nome/cidade do BR Code: sem acento, só A-Z 0-9 e espaço, em maiúsculas, com limite de tamanho. */
export const limpar = (s: string, max: number) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9 ]/g, '').trim().slice(0, max)

function cpfValido(d: string): boolean {
  const dv = (n: number) => (([...d.slice(0, n)].reduce((s, c, i) => s + Number(c) * (n + 1 - i), 0) * 10) % 11) % 10
  return !/^(\d)\1{10}$/.test(d) && dv(9) === Number(d[9]) && dv(10) === Number(d[10])
}

/** Deixa a chave como o banco espera: CPF/CNPJ só números, celular com +55. */
export function normalizarChavePix(chave: string): string {
  const k = chave.trim()
  if (k.includes('@')) return k.toLowerCase()
  if (!/^[\d\s().+/-]+$/.test(k)) return k // chave aleatória (tem letras)
  const d = k.replace(/\D/g, '')
  if (/^\+|\(/.test(k)) return d.startsWith('55') && d.length >= 12 ? `+${d}` : `+55${d}`
  if (d.length === 13 && d.startsWith('55')) return `+${d}`
  if (d.length === 11 && !cpfValido(d)) return `+55${d}`
  return d
}

export interface PixDados { chave: string; nome: string; cidade: string; valor?: number; txid?: string; descricao?: string }

export function gerarPix({ chave, nome, cidade, valor, txid, descricao }: PixDados): string {
  if (!chave.trim()) throw new Error('Chave Pix vazia')
  const conta = tlv('00', 'br.gov.bcb.pix') + tlv('01', normalizarChavePix(chave)) + (descricao ? tlv('02', descricao.slice(0, 40)) : '')
  const id = limpar(txid ?? '', 25) || '***'
  const corpo =
    tlv('00', '01') + tlv('26', conta) + tlv('52', '0000') + tlv('53', '986') +
    (valor && valor > 0 ? tlv('54', valor.toFixed(2)) : '') +
    tlv('58', 'BR') + tlv('59', limpar(nome, 25) || 'RECEBEDOR') + tlv('60', limpar(cidade, 15) || 'BRASIL') +
    tlv('62', tlv('05', id)) + '6304'
  return corpo + crc16(corpo)
}
