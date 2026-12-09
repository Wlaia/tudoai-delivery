/** Rede de celular às vezes "pendura" um pedido sem nunca responder. Depois de `ms`, desiste e avisa. */
export function comLimite<T>(fazer: (sinal: AbortSignal) => PromiseLike<T>, ms: number): Promise<T> {
  const ac = new AbortController()
  let relogio: ReturnType<typeof setTimeout>
  const estouro = new Promise<never>((_, recusar) => {
    relogio = setTimeout(() => { ac.abort(); recusar(new Error('tempo_esgotado')) }, ms)
  })
  return Promise.race([Promise.resolve(fazer(ac.signal)), estouro]).finally(() => clearTimeout(relogio))
}
