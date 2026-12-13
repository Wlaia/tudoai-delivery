import { describe, expect, it } from 'vitest'
import { problemaPin } from '@/lib/pin'

describe('regra do PIN novo, avisada antes de enviar', () => {
  it.each(['', '4821', '48291'])('pede 6 números: "%s"', (pin) => {
    expect(problemaPin(pin, '(24) 98888-7777')).toMatch(/6 números/)
  })
  it.each(['000000', '123456', '654321', '121212', '123123', '887777'])('recusa o fácil: %s', (pin) => {
    expect(problemaPin(pin, '(24) 98888-7777')).toMatch(/fácil de adivinhar/)
  })
  it('aceita um PIN comum', () => {
    expect(problemaPin('482913', '(24) 98888-7777')).toBeNull()
  })
})
