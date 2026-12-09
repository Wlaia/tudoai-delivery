/** Matriz do mês (semanas começando no domingo); null = célula vazia. */
export function monthMatrix(year: number, month0: number): (string | null)[][] {
  const first = new Date(year, month0, 1).getDay()
  const days = new Date(year, month0 + 1, 0).getDate()
  const cells: (string | null)[] = Array(first).fill(null)
  for (let d = 1; d <= days; d++) cells.push(`${year}-${String(month0 + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`)
  while (cells.length % 7) cells.push(null)
  const rows: (string | null)[][] = []
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7))
  return rows
}
export const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']

export const DIAS_SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const paraData = (s: string) => new Date(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10)))

/** Soma dias a uma data ISO (yyyy-mm-dd), sem mexer com fuso. */
export const addDays = (s: string, n: number) => { const d = paraData(s); d.setDate(d.getDate() + n); return iso(d) }
/** Domingo da semana da data. */
export const startOfWeek = (s: string) => addDays(s, -paraData(s).getDay())
/** Os 7 dias (domingo a sábado) da semana da data. */
export const weekDays = (s: string) => { const i = startOfWeek(s); return Array.from({ length: 7 }, (_, k) => addDays(i, k)) }
/** Soma meses mantendo o dia, limitado ao fim do mês de destino. */
export function addMonths(s: string, n: number) {
  const d = paraData(s); const dia = d.getDate()
  d.setDate(1); d.setMonth(d.getMonth() + n)
  d.setDate(Math.min(dia, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()))
  return iso(d)
}
