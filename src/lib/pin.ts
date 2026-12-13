/** Aviso antes de enviar. Quem decide é o banco (problema_pin, migration 0021): mantenha as duas regras iguais. */
export function problemaPin(pin: string, whatsapp: string): string | null {
  if (!/^\d{6}$/.test(pin)) return 'O PIN precisa ter 6 números.'
  const facil = /^(\d)\1{5}$|^(\d\d)\2\2$|^(\d{3})\3$/.test(pin) ||
    '01234567890'.includes(pin) || '09876543210'.includes(pin) ||
    whatsapp.replace(/\D/g, '').endsWith(pin)
  return facil ? 'Esse PIN é fácil de adivinhar. Escolha outro.' : null
}
