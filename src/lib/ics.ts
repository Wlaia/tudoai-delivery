const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
const stamp = (date: string, time: string) => `${date.replace(/-/g, '')}T${time.slice(0, 5).replace(':', '')}00`

/** Dobra linhas em 75 caracteres, como pede o RFC 5545. */
const fold = (l: string): string => (l.length <= 75 ? l : l.slice(0, 75) + '\r\n' + fold(' ' + l.slice(75)))

export interface EventoIcs { uid: string; titulo: string; data: string; hora: string; duracaoH?: number; local: string; descricao: string }

/** Evento em horário local ("flutuante"): o celular mostra a hora combinada, sem conversão de fuso. */
export function gerarIcs(e: EventoIcs): string {
  const [h, m] = e.hora.split(':').map(Number)
  const fim = new Date(2000, 0, 1, h + (e.duracaoH ?? 4), m)
  const dias = fim.getDate() - 1 // virou o dia?
  const dtFim = (() => {
    const d = new Date(`${e.data}T00:00:00`); d.setDate(d.getDate() + dias)
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    return stamp(iso, `${String(fim.getHours()).padStart(2, '0')}:${String(fim.getMinutes()).padStart(2, '0')}`)
  })()
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Bem Me Quer Festas e Eventos//PT-BR', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
    `UID:${e.uid}@bemmequer`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
    `DTSTART:${stamp(e.data, e.hora)}`, `DTEND:${dtFim}`,
    `SUMMARY:${esc(e.titulo)}`, `LOCATION:${esc(e.local)}`, `DESCRIPTION:${esc(e.descricao)}`, 'END:VEVENT', 'END:VCALENDAR',
  ].map(fold).join('\r\n') + '\r\n'
}
