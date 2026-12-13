import { useAsync } from './useAsync'
import { listSettings, listTemplates } from './adminApi'
import { MODELOS_PADRAO } from '@/lib/messages'

export function useConfig() {
  const r = useAsync(async () => ({ settings: await listSettings(), templates: { ...MODELOS_PADRAO, ...(await listTemplates()) } }))
  return r.status === 'ok' ? { ...r.data, carregado: true } : { settings: {} as Record<string, string>, templates: MODELOS_PADRAO, carregado: false }
}
