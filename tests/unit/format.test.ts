import { describe, expect, it } from 'vitest'
import { dateBR, isFutureDate, isValidWhatsapp, todayISO, toWaNumber, waLink } from '../../src/lib/format'

describe('format', () => {
  it('data dd/mm/aaaa', () => expect(dateBR('2026-12-25')).toBe('25/12/2026'))
  it('whatsapp brasileiro', () => {
    expect(isValidWhatsapp('(24) 99903-4081')).toBe(true)
    expect(isValidWhatsapp('5524999034081')).toBe(true)
    expect(isValidWhatsapp('2433334444')).toBe(true) // fixo
    expect(isValidWhatsapp('123')).toBe(false)
    expect(isValidWhatsapp('0024999034081')).toBe(false)
  })
  it('número do wa.me ganha 55 uma vez só', () => {
    expect(toWaNumber('(24) 99903-4081')).toBe('5524999034081')
    expect(toWaNumber('5524999034081')).toBe('5524999034081')
  })
  it('link do whatsapp codifica o texto', () =>
    expect(waLink('24999034081', 'Oi, tudo bem?')).toBe('https://wa.me/5524999034081?text=Oi%2C%20tudo%20bem%3F'))
  it('bloqueia hoje e passado; aceita amanhã', () => {
    const now = new Date(2026, 11, 9, 23, 59)
    expect(todayISO(now)).toBe('2026-12-09')
    expect(isFutureDate('2026-12-09', now)).toBe(false)
    expect(isFutureDate('2026-12-08', now)).toBe(false)
    expect(isFutureDate('2026-12-10', now)).toBe(true)
    expect(isFutureDate('', now)).toBe(false)
  })
})
