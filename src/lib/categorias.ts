/** "Doces & Bolos" → "doces-bolos" (sem acento, só letras, números e hífen). */
export const slugify = (nome: string) =>
  nome.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

/** Slug livre: se já existe, acrescenta -2, -3… */
export function slugLivre(nome: string, existentes: string[]) {
  const base = slugify(nome) || 'categoria'
  let s = base, n = 2
  while (existentes.includes(s)) s = `${base}-${n++}`
  return s
}

/** Move o item de `de` para `para` e devolve a nova lista (não altera a original). */
export function mover<T>(lista: T[], de: number, para: number): T[] {
  if (de === para || de < 0 || para < 0 || de >= lista.length || para >= lista.length) return lista
  const c = [...lista]; const [x] = c.splice(de, 1); c.splice(para, 0, x); return c
}
