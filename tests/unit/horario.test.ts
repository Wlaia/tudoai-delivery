import { describe, expect, it } from 'vitest'
import { lojaAberta, rotuloHorario } from '@/lib/horario'

const em = (hora: string) => new Date(`2026-12-13T${hora}:00-03:00`) // horário de Brasília

describe('horário da loja na tela', () => {
  it.each([['02:41', false], ['09:59', false], ['10:00', true], ['22:59', true], ['23:00', false]])('10h às 23h: %s -> %s', (hora, esperado) => {
    expect(lojaAberta('10:00', '23:00', em(hora))).toBe(esperado)
  })
  it.each([['17:59', false], ['23:30', true], ['01:59', true], ['02:00', false]])('18h às 2h: %s -> %s', (hora, esperado) => {
    expect(lojaAberta('18:00', '02:00', em(hora))).toBe(esperado)
  })
  it('sem horário válido fica aberta', () => {
    expect(lojaAberta(undefined, undefined, em('03:00'))).toBe(true)
    expect(lojaAberta('', '23:00', em('03:00'))).toBe(true)
    expect(lojaAberta('00:00', '00:00', em('03:00'))).toBe(true)
  })
  it('escreve o horário', () => {
    expect(rotuloHorario('10:00', '23:00')).toBe('10h–23h')
    expect(rotuloHorario('18:30', '02:00')).toBe('18h30–02h')
    expect(rotuloHorario(undefined, '23:00')).toBe('')
  })
})
