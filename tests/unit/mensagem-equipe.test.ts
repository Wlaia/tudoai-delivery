import { describe, expect, it } from 'vitest'
import { mensagemEquipe } from '@/lib/messages'

const p = { data: '2026-12-11', hora: '14:00:00', local: 'Rua A, nº 3', itens: [{ qty: 1, name: 'PULA PULA M' }, { qty: 2, name: 'TOTÓ' }] }

describe('mensagem para a equipe', () => {
  it('leva o aviso, os dados da montagem e os itens', () => {
    expect(mensagemEquipe(p, new Date('2026-12-10T12:00:00'))).toBe([
      '📣 *LEMBRETE – EVENTO AMANHÃ!* 🎉', '',
      'Olá, equipe! Contamos com a *pontualidade*, *responsabilidade* e *comprometimento* de todos. 🤝', '',
      '🗓️ *Montagem:* 11/12/2026 às 14:00', '📍 *Local:* Rua A, nº 3', '',
      '📦 *Itens:*', '• 1x PULA PULA M', '• 2x TOTÓ', '',
      'Agradecemos pela parceria e dedicação! 💛', '*Bem Me Quer Festas e Eventos* 🌼',
    ].join('\n'))
  })
  it('o título acompanha a data', () => {
    expect(mensagemEquipe(p, new Date('2026-12-11T08:00:00'))).toContain('*LEMBRETE – EVENTO HOJE!*')
    expect(mensagemEquipe(p, new Date('2026-12-01T08:00:00'))).toContain('*LEMBRETE – EVENTO DIA 11/12!*')
  })
})
