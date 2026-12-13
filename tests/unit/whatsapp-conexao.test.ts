// Conexão do número da loja: só o admin da loja mexe, e a chave da Evolution nunca volta para o site.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  atender: null as null | ((r: Request) => Promise<Response>),
  salvos: [] as { key: string; value: string; is_public: boolean; store_id: string }[],
}))

vi.mock('npm:@supabase/supabase-js@2', () => ({
  createClient: (_u: string, _k: string, o?: { global: { headers: { Authorization: string } } }) => {
    // sem cabeçalho = chave de serviço, que só lê o endereço das funções
    if (!o) return { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { value: 'https://supa/functions/v1/whatsapp-enviar' }, error: null }) }) }) }) }
    const quem = o.global.headers.Authorization.replace('Bearer ', '')
    return {
      from: () => ({ upsert: async (linha: (typeof h.salvos)[number]) => { h.salvos.push(linha); return { error: null } } }),
      auth: { getUser: async () => ({ data: { user: quem === 'invalido' ? null : { id: quem } }, error: null }) },
      rpc: async (nome: string, a: { p_store: string }) => ({ data: nome === 'is_store_admin' && quem === 'dono' && a.p_store === 'loja-1', error: null }),
    }
  },
}))
const env: Record<string, string> = { EVOLUTION_API_URL: 'http://evo', EVOLUTION_API_KEY: 'chave-secreta', WHATSAPP_SECRET: 'segredo' }
vi.stubGlobal('Deno', {
  env: { get: (k: string) => env[k] ?? 'x' },
  serve: (f: (r: Request) => Promise<Response>) => { h.atender = f },
})

/** Evolution em memória: state null = instância não existe. */
let state: string | null = null
const chamadas: string[] = []
const corpos: Record<string, any> = {}
const resposta = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status })
vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
  const caminho = `${init?.method ?? 'GET'} ${url.replace('http://evo', '')}`
  chamadas.push(caminho)
  if (init?.body) corpos[caminho] = JSON.parse(String(init.body))
  if (caminho.includes('/instance/fetchInstances')) return resposta([{ name: 'tudoai-loja-1', ownerJid: '5524999990000@s.whatsapp.net' }])
  if (caminho.includes('/connectionState/')) return state ? resposta({ instance: { state } }) : resposta({}, 404)
  if (caminho.includes('/instance/create')) { state = 'connecting'; return resposta({ qrcode: { base64: 'data:image/png;base64,NOVO' } }, 201) }
  if (caminho.includes('/instance/connect/')) return resposta({ base64: 'data:image/png;base64,DENOVO' })
  return resposta({})
}))

const caminho = '../../supabase/functions/whatsapp-conexao/index.ts'
await import(/* @vite-ignore */ caminho)

const chamar = async (acao: string, quem: string | null = 'dono', store_id = 'loja-1') => {
  const r = await h.atender!(new Request('http://funcao', {
    method: 'POST', headers: quem ? { Authorization: `Bearer ${quem}` } : {}, body: JSON.stringify({ store_id, acao }),
  }))
  const texto = await r.text()
  expect(texto).not.toContain('chave-secreta')
  return { status: r.status, corpo: JSON.parse(texto) as { estado?: string; qrcode?: string; erro?: string } }
}

beforeEach(() => { state = null; chamadas.length = 0; h.salvos.length = 0 })

describe('função whatsapp-conexao', () => {
  it('sem login responde 401', async () => {
    expect((await chamar('status', null)).status).toBe(401)
    expect((await chamar('status', 'invalido')).status).toBe(401)
    expect(chamadas).toEqual([])
  })

  it('quem não é admin da loja recebe 403 e nada é chamado na Evolution', async () => {
    expect((await chamar('conectar', 'outro')).status).toBe(403)
    expect((await chamar('conectar', 'dono', 'loja-2')).status).toBe(403)
    expect(chamadas).toEqual([])
  })

  it('status de quem nunca conectou é desconectado', async () => {
    expect((await chamar('status')).corpo).toEqual({ estado: 'desconectado' })
  })

  it('conectar cria a instância da loja, já enxuta, e devolve o QR', async () => {
    expect((await chamar('conectar')).corpo).toEqual({ estado: 'desconectado', qrcode: 'data:image/png;base64,NOVO' })
    expect(chamadas).toContain('POST /instance/create')
    expect(chamadas).toContain('POST /settings/set/tudoai-loja-1')
  })

  it('instância existente e fechada só pede outro QR', async () => {
    state = 'close'
    expect((await chamar('conectar')).corpo.qrcode).toBe('data:image/png;base64,DENOVO')
    expect(chamadas).not.toContain('POST /instance/create')
  })

  it('instância já aberta devolve conectado, sem QR', async () => {
    state = 'open'
    expect((await chamar('conectar')).corpo).toEqual({ estado: 'conectado' })
    expect((await chamar('status')).corpo).toEqual({ estado: 'conectado' })
  })

  it('com o número aberto, liga o recebimento e guarda o número para o botão do site', async () => {
    state = 'open'
    await chamar('status')
    expect(corpos['POST /webhook/set/tudoai-loja-1']).toEqual({ webhook: {
      enabled: true, url: 'https://supa/functions/v1/whatsapp-receber', headers: { 'x-whatsapp-secret': 'segredo' },
      byEvents: false, base64: false, events: ['MESSAGES_UPSERT'],
    } })
    expect(h.salvos).toEqual([{ store_id: 'loja-1', key: 'whatsapp_conectado', value: '5524999990000', is_public: true }])
  })

  it('desconectar faz logout da instância e tira o número do site', async () => {
    state = 'open'
    expect((await chamar('desconectar')).corpo).toEqual({ estado: 'desconectado' })
    expect(chamadas).toContain('DELETE /instance/logout/tudoai-loja-1')
    expect(h.salvos).toEqual([{ store_id: 'loja-1', key: 'whatsapp_conectado', value: '', is_public: true }])
  })

  it('o navegador pode chamar (CORS)', async () => {
    const r = await h.atender!(new Request('http://funcao', { method: 'OPTIONS' }))
    expect(r.headers.get('Access-Control-Allow-Origin')).toBe('*')
  })
})
