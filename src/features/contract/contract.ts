import { brl, comEscolhas, dateBR } from '@/lib/format'

export interface DadosContrato {
  empresa: string; enderecoEmpresa: string; whatsappEmpresa: string
  cliente: string; whatsappCliente: string
  data: string; hora: string; local: string; convidados: number | null
  itens: { name: string; qty: number; unit_price: number; details?: string }[]
  taxa: number; total: number; sinal: number; sinalPago: boolean; regras: string; numero: string
}

const limpa = (s: string) => s.replace(/\u00a0/g, ' ')
const R = (v: number) => limpa(brl(v))

/** Linhas do contrato em ordem (testável sem gerar PDF). */
export function linhasContrato(d: DadosContrato): { texto: string; estilo?: 'titulo' | 'sub' }[] {
  const L: { texto: string; estilo?: 'titulo' | 'sub' }[] = []
  L.push({ texto: 'CONTRATO DE PRESTAÇÃO DE SERVIÇOS PARA EVENTO', estilo: 'titulo' })
  L.push({ texto: `Contrato nº ${d.numero}` })
  L.push({ texto: 'CONTRATADA', estilo: 'sub' })
  L.push({ texto: `${d.empresa} · ${d.enderecoEmpresa} · WhatsApp ${d.whatsappEmpresa}` })
  L.push({ texto: 'CONTRATANTE', estilo: 'sub' })
  L.push({ texto: `${d.cliente} · WhatsApp ${d.whatsappCliente}` })
  L.push({ texto: 'EVENTO', estilo: 'sub' })
  L.push({ texto: `Data: ${dateBR(d.data)} às ${d.hora.slice(0, 5)}${d.convidados ? ` · ${d.convidados} convidados` : ''}` })
  L.push({ texto: `Local: ${d.local}` })
  L.push({ texto: 'ITENS CONTRATADOS', estilo: 'sub' })
  for (const i of d.itens) L.push({ texto: `${i.qty} x ${comEscolhas(i)} - ${R(i.unit_price * i.qty)}` })
  L.push({ texto: 'VALORES', estilo: 'sub' })
  L.push({ texto: `Deslocamento: ${R(d.taxa)}` })
  L.push({ texto: `Total: ${R(d.total)}` })
  L.push({ texto: d.sinal >= d.total ? `Pagamento total: ${R(d.total)} (${d.sinalPago ? 'recebido' : 'a receber'})` : `Sinal: ${R(d.sinal)} (${d.sinalPago ? 'recebido' : 'a receber'}) · Saldo: ${R(d.total - (d.sinalPago ? d.sinal : 0))}` })
  L.push({ texto: 'REGRAS DE CANCELAMENTO', estilo: 'sub' })
  L.push({ texto: d.regras.trim() || '(definir regras de cancelamento nas Configurações)' })
  return L
}

/** Gera o PDF no navegador (jsPDF carregado sob demanda). */
export async function gerarContratoPdf(d: DadosContrato): Promise<Blob> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const larg = 180
  let y = 20
  const nova = (h: number) => { if (y + h > 280) { doc.addPage(); y = 20 } }
  for (const l of linhasContrato(d)) {
    doc.setFont('helvetica', l.estilo ? 'bold' : 'normal')
    doc.setFontSize(l.estilo === 'titulo' ? 15 : l.estilo === 'sub' ? 11 : 10.5)
    const partes = doc.splitTextToSize(limpa(l.texto), larg) as string[]
    if (l.estilo === 'sub') y += 3
    nova(partes.length * 5 + 2)
    doc.text(partes, 15, y)
    y += partes.length * 5 + (l.estilo ? 2 : 1)
  }
  nova(40); y += 18
  doc.setDrawColor(0); doc.line(15, y, 90, y); doc.line(110, y, 195, y)
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5)
  doc.text('Contratante', 15, y + 5); doc.text('Contratada', 110, y + 5)
  return doc.output('blob')
}
