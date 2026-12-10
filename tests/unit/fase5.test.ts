import { describe, expect, it } from 'vitest'
import { gerarIcs } from '../../src/lib/ics'
import { montarChecklist } from '../../src/lib/checklist'
import { lembretesDeHoje } from '../../src/lib/reminders'
import { gerarContratoPdf, linhasContrato, type DadosContrato } from '../../src/features/contract/contract'

const contrato: DadosContrato = { empresa: 'Bem Me Quer', enderecoEmpresa: 'Angra', whatsappEmpresa: '5524999034081', cliente: 'Maria Souza', whatsappCliente: '24999990000',
  data: '2027-01-15', hora: '14:00:00', local: 'Rua A, 10', convidados: 30, itens: [{ name: 'Plataforma 360', qty: 1, unit_price: 100 }],
  taxa: 50, total: 150, sinal: 45, sinalPago: true, regras: 'Cancelamento ate 7 dias antes.', numero: 'ABC123' }

describe('ics', () => {
  it('gera evento com hora local, fim 4h depois e CRLF', () => {
    const s = gerarIcs({ uid: 'x1', titulo: 'Festa, da Maria', data: '2027-01-15', hora: '14:00:00', local: 'Rua A; 10', descricao: 'l1\nl2' })
    expect(s).toContain('DTSTART:20270115T140000'); expect(s).toContain('DTEND:20270115T180000')
    expect(s).toContain('SUMMARY:Festa\\, da Maria'); expect(s).toContain('LOCATION:Rua A\; 10'); expect(s).toContain('DESCRIPTION:l1\\nl2')
    expect(s.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true)
  })
  it('evento que termina depois da meia-noite vira o dia no fim', () => {
    expect(gerarIcs({ uid: 'x', titulo: 't', data: '2027-01-15', hora: '22:00', local: '', descricao: '', duracaoH: 4 })).toContain('DTEND:20270116T020000')
  })
})
describe('checklist', () => {
  it('soma avulso e conteúdo de pacote', () => {
    const r = montarChecklist(
      [{ name: 'Festa', qty: 2, package_id: 'p', item_id: null }, { name: 'Bolo', qty: 1, package_id: null, item_id: 'b' }],
      { p: [{ name: 'Bolo', qty: 1 }, { name: 'Plataforma', qty: 1 }] })
    expect(r).toEqual([{ name: 'Bolo', qty: 3 }, { name: 'Plataforma', qty: 2 }])
  })
})
describe('lembretes', () => {
  const b = (o: object) => ({ id: '1', event_date: '2027-01-10', status: 'confirmado', booking_events: [], ...o })
  it('7 dias, véspera e pós-evento, cada um uma vez', () => {
    expect(lembretesDeHoje([b({ event_date: '2027-01-15' })], '2027-01-10').map((x) => x.tipo)).toEqual(['confirmar_7d'])
    expect(lembretesDeHoje([b({ event_date: '2027-01-11' })], '2027-01-10').map((x) => x.tipo)).toEqual(['vespera'])
    expect(lembretesDeHoje([b({ event_date: '2027-01-09', status: 'realizado' })], '2027-01-10').map((x) => x.tipo)).toEqual(['pos_evento'])
    expect(lembretesDeHoje([b({ event_date: '2027-01-11', booking_events: [{ note: 'lembrete:vespera' }] })], '2027-01-10')).toEqual([])
  })
  it('ignora pendente, longe demais e passado antigo', () => {
    expect(lembretesDeHoje([b({ status: 'pendente', event_date: '2027-01-11' }), b({ event_date: '2027-01-30' }), b({ event_date: '2027-01-01', status: 'realizado' })], '2027-01-10')).toEqual([])
  })
})
describe('contrato', () => {
  it('traz dados essenciais e as regras', () => {
    const t = linhasContrato(contrato).map((l) => l.texto).join('\n')
    expect(t).toContain('Maria Souza'); expect(t).toContain('15/01/2027'); expect(t).toContain('Cancelamento ate 7 dias antes.')
    expect(t).toContain('Total: R$ 150,00')
  })
  it('gera um PDF de verdade', async () => {
    const blob = await gerarContratoPdf(contrato)
    const head = new TextDecoder().decode(new Uint8Array(await blob.arrayBuffer()).slice(0, 5))
    expect(head).toBe('%PDF-'); expect(blob.size).toBeGreaterThan(1500)
  })
})

describe('escolhas do produto', () => {
  it('aparecem na linha do contrato', () => {
    const t = linhasContrato({ ...contrato, itens: [{ name: 'Buffet', qty: 1, unit_price: 7800, details: '80 pessoas' }] }).map((l) => l.texto)
    expect(t).toContain('1 x Buffet (80 pessoas) - R$ 7.800,00')
    expect(linhasContrato(contrato).map((l) => l.texto)).toContain('1 x Plataforma 360 - R$ 100,00')
  })
  it('separam linhas do mesmo item na lista de montagem', () => {
    const l = { name: 'Salgados', qty: 1, package_id: null, item_id: 's' }
    expect(montarChecklist([{ ...l, details: 'Sabores: Kibe' }, { ...l, details: 'Sabores: Coxinha' }], {}).map((x) => x.name))
      .toEqual(['Salgados (Sabores: Coxinha)', 'Salgados (Sabores: Kibe)'])
  })
})
