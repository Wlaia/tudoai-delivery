// A função roda no Deno; aqui o Deno, o web-push e o Supabase são substituídos por versões em memória.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  atender: null as null | ((r: Request) => Promise<Response>),
  enviados: [] as string[],
  subs: [
    { id: '1', store_id: 'loja-1', endpoint: 'da-loja-1', p256dh: 'p', auth: 'a' },
    { id: '2', store_id: 'loja-2', endpoint: 'da-loja-2', p256dh: 'p', auth: 'a' },
  ],
}))

vi.mock('npm:web-push@3', () => ({
  default: { setVapidDetails: () => {}, sendNotification: async (s: { endpoint: string }) => { h.enviados.push(s.endpoint) } },
}))
vi.mock('npm:@supabase/supabase-js@2', () => ({
  createClient: () => ({
    from: () => ({
      select: () => {
        let linhas = h.subs
        const alvo = {
          eq: (c: string, v: string) => { linhas = linhas.filter((l) => (l as Record<string, string>)[c] === v); return alvo },
          then: (ok: (r: unknown) => unknown) => Promise.resolve({ data: linhas }).then(ok),
        }
        return alvo
      },
    }),
  }),
}))
vi.stubGlobal('Deno', {
  env: { get: (k: string) => (k === 'PUSH_SECRET' ? 'segredo' : 'x') },
  serve: (f: (r: Request) => Promise<Response>) => { h.atender = f },
})

const caminho = '../../supabase/functions/notify-booking/index.ts'
await import(/* @vite-ignore */ caminho)

const chamar = (corpo: unknown) => h.atender!(new Request('http://funcao', {
  method: 'POST', headers: { 'x-push-secret': 'segredo' }, body: JSON.stringify(corpo),
}))

beforeEach(() => { h.enviados.length = 0 })

describe('função notify-booking', () => {
  it('avisa só os aparelhos da loja do pedido', async () => {
    await chamar({ store_id: 'loja-2', booking_id: 'b', name: 'Maria', date: '2026-12-20' })
    expect(h.enviados).toEqual(['da-loja-2'])
  })

  it('sem loja no corpo, não avisa ninguém', async () => {
    const r = await chamar({ booking_id: 'b', name: 'Maria', date: '2026-12-20' })
    expect(r.status).toBe(400)
    expect(h.enviados).toEqual([])
  })
})
