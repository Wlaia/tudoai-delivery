// A função roda no Deno; aqui o Deno, o Supabase e a Evolution são substituídos por versões em memória.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  atender: null as null | ((r: Request) => Promise<Response>),
  fila: [] as Record<string, unknown>[],
  pedidos: {} as Record<string, Record<string, unknown>>,
  settings: [] as { store_id: string; key: string; value: string }[],
  modelos: [] as { store_id: string; key: string; body: string }[],
  chamadas: [] as { nome: string; args?: Record<string, unknown> }[],
}))

vi.mock('npm:@supabase/supabase-js@2', () => ({
  createClient: () => ({
    rpc: async (nome: string, args?: Record<string, unknown>) => {
      h.chamadas.push({ nome, args })
      return { data: nome === 'whatsapp_reservar' ? h.fila : null, error: null }
    },
    from: (tabela: string) => ({
      select: () => {
        let linhas: Record<string, unknown>[] = tabela === 'bookings' ? Object.values(h.pedidos) : tabela === 'settings' ? h.settings : h.modelos
        const q = {
          eq: (c: string, v: string) => { linhas = linhas.filter((l) => l[c] === v); return q },
          maybeSingle: async () => ({ data: linhas[0] ?? null, error: null }),
          then: (ok: (r: unknown) => unknown) => Promise.resolve({ data: linhas, error: null }).then(ok),
        }
        return q
      },
    }),
  }),
}))
const env: Record<string, string> = {
  WHATSAPP_SECRET: 'segredo', EVOLUTION_API_URL: 'http://evo/', EVOLUTION_API_KEY: 'chave-secreta', SITE_URL: 'https://site',
}
vi.stubGlobal('Deno', {
  env: { get: (k: string) => env[k] ?? 'x' },
  serve: (f: (r: Request) => Promise<Response>) => { h.atender = f },
})
const evolution = vi.fn()
vi.stubGlobal('fetch', evolution)

const caminho = '../../supabase/functions/whatsapp-enviar/index.ts'
await import(/* @vite-ignore */ caminho)

const chamar = (segredo = 'segredo') => h.atender!(new Request('http://funcao', { method: 'POST', headers: { 'x-whatsapp-secret': segredo }, body: '{}' }))
const linha = (id: string, extra: Record<string, unknown> = {}) => ({ id, store_id: 'loja-1', booking_id: 'p1', kind: 'acompanhar', phone: '5524999990000', ...extra })
const enviado = (n = 0) => JSON.parse(evolution.mock.calls[n][1].body) as { number: string; text: string; delay: number }
const conclusoes = () => h.chamadas.filter((c) => c.nome === 'whatsapp_concluir').map((c) => c.args!)
const pedido = (extra: Record<string, unknown> = {}) => ({
  id: 'p1', token: 'abc', status: 'pendente', total: '42.50', address: 'Rua A, 10', zone_id: 'z', decline_reason: null, payment_method: 'dinheiro',
  change_for: null, balance_paid: false, deposit_paid: false, customers: { name: 'Maria Souza' }, delivery_zones: { name: 'Centro' },
  booking_items: [{ name: 'Pizza', qty: 2, details: 'calabresa' }], stores: { name: 'Loja Um', slug: 'tudoai' }, ...extra,
})

beforeEach(() => {
  h.chamadas.length = 0
  h.fila = [linha('a')]
  h.pedidos = { p1: pedido() }
  h.settings = []
  h.modelos = []
  evolution.mockReset()
  evolution.mockImplementation(async () => new Response('{}', { status: 201 }))
})

describe('função whatsapp-enviar', () => {
  it('sem o segredo responde 403 e não reserva nada', async () => {
    expect((await chamar('errado')).status).toBe(403)
    expect(h.chamadas).toEqual([])
  })

  it('envia pela instância da loja, com o nome da loja e o número do pedido, sem link', async () => {
    h.settings = [{ store_id: 'loja-1', key: 'company_name', value: 'Açaí da Praça' }]
    expect(await (await chamar()).json()).toEqual({ enviadas: 1, falhas: 0 })
    expect(evolution.mock.calls[0][0]).toBe('http://evo/message/sendText/tudoai-loja-1')
    expect(evolution.mock.calls[0][1].headers.apikey).toBe('chave-secreta')
    expect(enviado()).toMatchObject({ number: '5524999990000', delay: 1500 })
    expect(enviado().text).toContain('Açaí da Praça')
    expect(enviado().text).toContain('*nº ABC*')
    expect(enviado().text).not.toContain('https://')
    expect(conclusoes()).toEqual([{ p_id: 'a', p_ok: true }])
  })

  it('modelo da loja que ainda usa {link} recebe o link, com /l/<slug> fora da tudoai', async () => {
    h.modelos = [{ store_id: 'loja-1', key: 'auto_acompanhar', body: '{link}' }]
    h.pedidos.p1 = pedido({ stores: { name: 'Loja Dois', slug: 'dois' } })
    await chamar()
    expect(enviado().text).toContain('https://site/l/dois/pedido/abc')
  })

  it('a resposta leva itens, pagamento, entrega, desconto e a previsão contada do aceite', async () => {
    h.settings = [{ store_id: 'loja-1', key: 'delivery_eta', value: '20-40 min' }]
    h.pedidos.p1 = pedido({ status: 'aguardando_sinal', accepted_at: '2026-12-13T23:12:00Z', delivery_fee: '5.00', discount: '1.36', change_for: '100' })
    await chamar()
    const texto = enviado().text.replace(/\u00a0/g, ' ')
    for (const s of ['EM PREPARO', '➡️ 2x Pizza (calabresa)', 'troco para *R$ 100,00*', 'taxa: *R$ 5,00*', '🏠 Rua A, 10, Centro', 'entre 20:32 e 20:52', 'Desconto: *R$ 1,36*', 'Total: *R$ 42,50*'])
      expect(texto).toContain(s)
  })

  it.each([
    ['pendente', 'z', 'Aguardando a loja aceitar', 'Previsão: 30–50 min'],
    ['confirmado', 'z', 'SAIU PARA ENTREGA', null],
    ['confirmado', null, 'PRONTO PARA RETIRADA', null],
    ['realizado', 'z', 'ENTREGUE', null],
    ['recusado', 'z', 'RECUSADO', null],
    ['cancelado', 'z', 'CANCELADO', null],
  ])('a resposta diz a situação atual: %s', async (status, zone_id, situacao, previsao) => {
    h.pedidos.p1 = pedido({ status, zone_id })
    await chamar()
    expect(enviado().text).toContain(situacao)
    if (previsao) expect(enviado().text).toContain(previsao)
    else expect(enviado().text).not.toContain('Previsão')
  })

  it('o aviso de aceite conta a previsão a partir de quando entrou na fila', async () => {
    h.fila = [linha('a', { kind: 'em_preparo', created_at: '2026-12-13T23:12:00Z' })]
    await chamar()
    expect(enviado().text).toContain('Previsão: entre 20:42 e 21:02')
  })

  it('usa o modelo editado pela loja', async () => {
    h.modelos = [{ store_id: 'loja-1', key: 'auto_acompanhar', body: 'Oi {nome}, anotado!' }]
    await chamar()
    expect(enviado().text).toBe('Oi Maria, anotado!')
  })

  it('ao motoboy vai o endereço, os itens e o que cobrar; pedido pago vira "já pago"', async () => {
    h.fila = [linha('a', { kind: 'motoboy', phone: '5524888880000' })]
    await chamar()
    expect(enviado().text).toContain('2x Pizza (calabresa)')
    expect(enviado().text).toContain('(Dinheiro)')
    h.pedidos.p1 = pedido({ deposit_paid: true })
    await chamar()
    expect(enviado(1).text).toContain('(já pago)')
  })

  it('número sem WhatsApp conclui como falha definitiva', async () => {
    evolution.mockImplementation(async () => new Response('{"response":{"message":[{"exists":false,"number":"5524999990000"}]}}', { status: 400 }))
    expect(await (await chamar()).json()).toEqual({ enviadas: 0, falhas: 1 })
    expect(conclusoes()[0]).toMatchObject({ p_ok: false, p_definitivo: true })
  })

  it('erro 500 ou rede fora é falha comum e segue para a próxima', async () => {
    h.fila = [linha('a'), linha('b'), linha('c')]
    evolution.mockImplementationOnce(async () => new Response('caiu chave-secreta', { status: 500 }))
      .mockImplementationOnce(async () => { throw new Error('rede fora') })
    expect(await (await chamar()).json()).toEqual({ enviadas: 1, falhas: 2 })
    expect(conclusoes()[0]).toMatchObject({ p_id: 'a', p_ok: false, p_definitivo: false })
    expect(String(conclusoes()[0].p_erro)).not.toContain('chave-secreta')
    expect(conclusoes()[1]).toMatchObject({ p_id: 'b', p_ok: false, p_definitivo: false })
    expect(conclusoes()[2]).toEqual({ p_id: 'c', p_ok: true })
  })

  it('pedido que sumiu não é enviado', async () => {
    h.pedidos = {}
    await chamar()
    expect(evolution).not.toHaveBeenCalled()
    expect(conclusoes()[0]).toMatchObject({ p_ok: false, p_definitivo: true })
  })
})
