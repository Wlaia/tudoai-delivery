// Mensagem que chega no número da loja (webhook da Evolution): só o pedido de acompanhamento interessa.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  atender: null as null | ((r: Request) => Promise<Response>),
  chamadas: [] as { nome: string; args: Record<string, string> }[],
}))
vi.mock('npm:@supabase/supabase-js@2', () => ({
  createClient: () => ({ rpc: async (nome: string, args: Record<string, string>) => { h.chamadas.push({ nome, args }); return { data: true, error: null } } }),
}))
vi.stubGlobal('Deno', {
  env: { get: (k: string) => (k === 'WHATSAPP_SECRET' ? 'segredo' : 'x') },
  serve: (f: (r: Request) => Promise<Response>) => { h.atender = f },
})
const caminho = '../../supabase/functions/whatsapp-receber/index.ts'
await import(/* @vite-ignore */ caminho)

const LOJA = '11111111-2222-3333-4444-555555555555'
const evento = (text: string, key: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) => ({
  event: 'messages.upsert', instance: `tudoai-${LOJA}`,
  data: { key: { remoteJid: '5524999990000@s.whatsapp.net', fromMe: false, ...key }, message: { conversation: text } }, ...extra,
})
const chegar = (corpo: unknown, segredo = 'segredo') =>
  h.atender!(new Request('http://funcao', { method: 'POST', headers: { 'x-whatsapp-secret': segredo }, body: JSON.stringify(corpo) }))
const PEDIDO = 'Quero acompanhar meu pedido nº 5F1CCD'

beforeEach(() => { h.chamadas.length = 0 })

describe('função whatsapp-receber', () => {
  it('sem o segredo responde 403', async () => {
    expect((await chegar(evento(PEDIDO), 'errado')).status).toBe(403)
    expect(h.chamadas).toEqual([])
  })

  it('o pedido de acompanhamento vai para o banco com loja, código e telefone', async () => {
    expect((await chegar(evento(PEDIDO))).status).toBe(200)
    expect(h.chamadas).toEqual([{ nome: 'whatsapp_acompanhar', args: { p_store: LOJA, p_codigo: '5F1CCD', p_telefone: '5524999990000' } }])
  })

  it('aceita texto digitado à mão e mensagem estendida', async () => {
    await chegar({ ...evento(''), data: { key: { remoteJid: '5524999990000@s.whatsapp.net' }, message: { extendedTextMessage: { text: 'oi, quero Acompanhar o meu pedido n 5f1ccd por favor' } } } })
    expect(h.chamadas[0].args.p_codigo).toBe('5f1ccd')
  })

  it('com endereço @lid, usa o número que vem ao lado', async () => {
    await chegar(evento(PEDIDO, { remoteJid: '123456@lid', remoteJidAlt: '5524988887777@s.whatsapp.net' }))
    await chegar(evento(PEDIDO, { remoteJid: '123456@lid', senderPn: '5524977776666@s.whatsapp.net' }))
    expect(h.chamadas.map((c) => c.args.p_telefone)).toEqual(['5524988887777', '5524977776666'])
  })

  it.each([
    ['conversa comum', evento('Oi, tudo bem?')],
    ['outra frase com o número', evento('Sobre o meu pedido nº 5F1CCD')],
    ['mensagem da própria loja', evento(PEDIDO, { fromMe: true })],
    ['grupo', evento(PEDIDO, { remoteJid: '123@g.us' })],
    ['@lid sem número', evento(PEDIDO, { remoteJid: '123456@lid' })],
    ['instância de fora', { ...evento(PEDIDO), instance: 'outra-coisa' }],
    ['outro evento', { ...evento(PEDIDO), event: 'connection.update' }],
  ])('ignora %s', async (_, corpo) => {
    expect((await chegar(corpo)).status).toBe(200)
    expect(h.chamadas).toEqual([])
  })
})
