import { describe, expect, it } from 'vitest'
import { comLimite } from '@/lib/limite'

describe('comLimite', () => {
  it('devolve a resposta quando chega a tempo', async () => {
    await expect(comLimite(() => Promise.resolve('ok'), 50)).resolves.toBe('ok')
  })
  it('desiste e cancela quando nunca responde', async () => {
    let sinal: AbortSignal | undefined
    await expect(comLimite((s) => { sinal = s; return new Promise(() => {}) }, 10)).rejects.toThrow('tempo_esgotado')
    expect(sinal?.aborted).toBe(true)
  })
})
