import { useCallback, useEffect, useState } from 'react'

/** Carrega dados com estados explícitos de carregando/erro e recarregar(). */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [s, setS] = useState<{ status: 'loading' } | { status: 'error' } | { status: 'ok'; data: T }>({ status: 'loading' })
  const [n, setN] = useState(0)
  useEffect(() => {
    let vivo = true
    fn().then((data) => vivo && setS({ status: 'ok', data }), () => vivo && setS({ status: 'error' }))
    return () => { vivo = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, ...deps])
  const recarregar = useCallback(() => setN((x) => x + 1), [])
  return { ...s, recarregar }
}
