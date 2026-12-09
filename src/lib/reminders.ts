export type TipoLembrete = 'confirmar_7d' | 'vespera' | 'pos_evento'
export const ROTULO_LEMBRETE: Record<TipoLembrete, { titulo: string; modelo: string }> = {
  confirmar_7d: { titulo: 'Confirmar presença (faltam até 7 dias)', modelo: 'lembrete' },
  vespera: { titulo: 'Véspera da festa', modelo: 'lembrete' },
  pos_evento: { titulo: 'Agradecer e pedir avaliação', modelo: 'agradecimento' },
}
export const MARCA = (t: TipoLembrete) => `lembrete:${t}`

export interface BookingLembrete { id: string; event_date: string; status: string; booking_events?: { note: string }[] }

const dias = (de: string, ate: string) => Math.round((Date.parse(`${ate}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) / 864e5)

/** O que ainda precisa ser enviado hoje (some depois que a marca "lembrete:<tipo>" é gravada). */
export function lembretesDeHoje<T extends BookingLembrete>(bs: T[], hoje: string): { tipo: TipoLembrete; booking: T }[] {
  const out: { tipo: TipoLembrete; booking: T }[] = []
  for (const b of bs) {
    const feito = (t: TipoLembrete) => (b.booking_events ?? []).some((e) => e.note === MARCA(t))
    const falta = dias(hoje, b.event_date)
    if (b.status === 'confirmado') {
      if (falta === 1 && !feito('vespera')) out.push({ tipo: 'vespera', booking: b })
      else if (falta >= 2 && falta <= 7 && !feito('confirmar_7d')) out.push({ tipo: 'confirmar_7d', booking: b })
    }
    if ((b.status === 'confirmado' || b.status === 'realizado') && falta <= -1 && falta >= -3 && !feito('pos_evento'))
      out.push({ tipo: 'pos_evento', booking: b })
  }
  return out
}
