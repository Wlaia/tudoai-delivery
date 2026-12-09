export interface Endereco { logradouro: string; bairro: string; cidade: string; uf: string }

export const soDigitos = (v: string) => v.replace(/\D/g, '')
export const maskCep = (v: string) => { const d = soDigitos(v).slice(0, 8); return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d }

/** Busca o endereço no ViaCEP (só o CEP digitado sai do navegador). Devolve null se não existir. */
export async function buscarCep(cep: string, f: typeof fetch = fetch): Promise<Endereco | null> {
  const d = soDigitos(cep)
  if (d.length !== 8) return null
  const r = await f(`https://viacep.com.br/ws/${d}/json/`)
  if (!r.ok) throw new Error('cep_indisponivel')
  const j = await r.json() as { erro?: boolean | string; logradouro?: string; bairro?: string; localidade?: string; uf?: string }
  if (j.erro) return null
  return { logradouro: j.logradouro ?? '', bairro: j.bairro ?? '', cidade: j.localidade ?? '', uf: j.uf ?? '' }
}

/** "Rua X, Bairro, Cidade - UF" (sem partes vazias). O número a pessoa completa. */
export const formatarEndereco = (e: Endereco) =>
  [e.logradouro, e.bairro, e.cidade && e.uf ? `${e.cidade} - ${e.uf}` : e.cidade].filter(Boolean).join(', ')

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Pedaços comparáveis de um nome: separa por "/" e parênteses, tira "(exemplo)" e termos curtos. */
const partes = (nome: string) =>
  norm(nome.replace(/\(exemplo\)/gi, '')).split(/[\/()]/).map((x) => x.trim()).filter((x) => x.length >= 4)

/** Escolhe a zona de deslocamento: primeiro pelo bairro, depois pela cidade (só se for uma única). */
export function zonaDoEndereco<Z extends { id: string; name: string; city: string }>(zonas: Z[], e: Endereco): Z | null {
  const daCidade = zonas.filter((z) => norm(z.city) === norm(e.cidade))
  const b = partes(e.bairro)
  if (b.length) {
    const porBairro = daCidade.filter((z) => partes(z.name).some((p) => b.some((x) => x.includes(p) || p.includes(x))))
    if (porBairro.length === 1) return porBairro[0]
  }
  return daCidade.length === 1 ? daCidade[0] : null
}
