import { describe, expect, it } from 'vitest'
import { addDays, addMonths, startOfWeek, weekDays } from '@/lib/calendar'

describe('calendário', () => {
  it('soma dias atravessando mês e ano', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28')
  })
  it('semana começa no domingo', () => {
    expect(startOfWeek('2026-12-09')).toBe('2026-12-06') // quarta → domingo
    expect(weekDays('2026-12-06')).toHaveLength(7)
    expect(weekDays('2026-12-09')[6]).toBe('2026-12-12')
  })
  it('soma meses sem estourar o fim do mês', () => {
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28')
    expect(addMonths('2026-12-15', 1)).toBe('2027-01-15')
    expect(addMonths('2026-01-15', -1)).toBe('2025-12-15')
  })
})
