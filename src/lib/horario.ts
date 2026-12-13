import { useEffect, useState } from 'react'

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/

/**
 * Aviso na tela. Quem decide é o banco (loja_aberta, migration 0022): mantenha as duas regras iguais.
 * Horário de Brasília, seja qual for o fuso do aparelho.
 */
export function lojaAberta(abre: string | undefined, fecha: string | undefined, agora: Date): boolean {
  if (!abre || !fecha || !HORA.test(abre) || !HORA.test(fecha) || abre === fecha) return true
  const t = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(agora)
  return abre < fecha ? t >= abre && t < fecha : t >= abre || t < fecha
}

export const horaCurta = (h: string) => `${h.slice(0, 2)}h${h.slice(3) === '00' ? '' : h.slice(3)}`

export const rotuloHorario = (abre?: string, fecha?: string) =>
  abre && fecha && HORA.test(abre) && HORA.test(fecha) && abre !== fecha ? `${horaCurta(abre)}–${horaCurta(fecha)}` : ''

/** Relógio que anda com a página aberta, para a loja abrir e fechar sem recarregar. */
export function useAgora(intervalo = 30000) {
  const [agora, setAgora] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setAgora(new Date()), intervalo)
    return () => clearInterval(id)
  }, [intervalo])
  return agora
}
