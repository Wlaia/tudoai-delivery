import { beforeEach, describe, expect, it, vi } from 'vitest'

// O Supabase e o navegador são externos: aqui só uma tabela em memória e uma inscrição de push.
const h = vi.hoisted(() => {
  vi.stubEnv('VITE_VAPID_PUBLIC_KEY', 'AAAA')
  type Linha = Record<string, string>
  const tabela: Linha[] = []
  const chamadas: { conflito?: string } = {}
  const filtro = (apagar: boolean) => {
    const conds: [string, string][] = []
    const casa = (l: Linha) => conds.every(([c, v]) => l[c] === v)
    const alvo = {
      eq: (c: string, v: string) => { conds.push([c, v]); return alvo },
      then: (ok: (r: unknown) => unknown) => {
        const achados = tabela.filter(casa)
        if (apagar) for (const l of achados) tabela.splice(tabela.indexOf(l), 1)
        return Promise.resolve({ data: achados, error: null }).then(ok)
      },
    }
    return alvo
  }
  const supabase = {
    from: () => ({
      upsert: async (l: Linha, o: { onConflict: string }) => { chamadas.conflito = o.onConflict; tabela.push(l); return { error: null } },
      select: () => filtro(false),
      delete: () => filtro(true),
    }),
  }
  return { tabela, chamadas, supabase }
})

vi.mock('@/lib/supabase', () => ({ supabase: h.supabase }))

let inscrito = false
const inscricao = {
  endpoint: 'aparelho-1',
  toJSON: () => ({ keys: { p256dh: 'p', auth: 'a' } }),
  unsubscribe: vi.fn(async () => { inscrito = false; return true }),
}
const registro = {
  pushManager: {
    getSubscription: async () => (inscrito ? inscricao : null),
    subscribe: async () => { inscrito = true; return inscricao },
  },
}
vi.stubGlobal('navigator', { serviceWorker: { ready: Promise.resolve(registro) } })
vi.stubGlobal('window', { PushManager: {}, Notification: {} })
vi.stubGlobal('Notification', { permission: 'granted', requestPermission: async () => 'granted' })

const { ativarAvisos, avisosAtivos, desativarAvisos } = await import('@/lib/push')

beforeEach(() => { h.tabela.length = 0; inscrito = false; inscricao.unsubscribe.mockClear() })

describe('avisos no celular por loja', () => {
  it('grava a inscrição com a loja', async () => {
    await ativarAvisos('loja-1')
    expect(h.tabela).toEqual([{ store_id: 'loja-1', endpoint: 'aparelho-1', p256dh: 'p', auth: 'a' }])
    expect(h.chamadas.conflito).toBe('store_id,endpoint')
  })

  it('o aparelho inscrito numa loja não aparece como ativo em outra', async () => {
    await ativarAvisos('loja-1')
    expect(await avisosAtivos('loja-1')).toBe(true)
    expect(await avisosAtivos('loja-2')).toBe(false)
  })

  it('desligar numa loja mantém os avisos da outra', async () => {
    await ativarAvisos('loja-1')
    await ativarAvisos('loja-2')
    await desativarAvisos('loja-1')
    expect(h.tabela.map((l) => l.store_id)).toEqual(['loja-2'])
    expect(inscricao.unsubscribe).not.toHaveBeenCalled()
    await desativarAvisos('loja-2')
    expect(h.tabela).toEqual([])
    expect(inscricao.unsubscribe).toHaveBeenCalledOnce()
  })
})
