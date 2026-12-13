import { supabase } from '@/lib/supabase'

const CHAVE = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined

export const pushDisponivel = () =>
  !!CHAVE && !!supabase && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

const base64ParaBytes = (b64: string) => {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4)
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

async function inscricaoAtual() {
  const reg = await navigator.serviceWorker.ready
  return reg.pushManager.getSubscription()
}

/** O navegador tem uma inscrição só; cada loja em que ela vale tem sua linha no banco. */
export async function avisosAtivos(storeId: string): Promise<boolean> {
  if (!pushDisponivel() || Notification.permission !== 'granted') return false
  const sub = await inscricaoAtual()
  if (!sub) return false
  const { data, error } = await supabase!.from('push_subscriptions').select('id').eq('store_id', storeId).eq('endpoint', sub.endpoint)
  if (error) throw new Error(error.message)
  return !!data?.length
}

export async function ativarAvisos(storeId: string): Promise<'ok' | 'negado'> {
  if ((await Notification.requestPermission()) !== 'granted') return 'negado'
  const reg = await navigator.serviceWorker.ready
  const sub = (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64ParaBytes(CHAVE!) }))
  const j = sub.toJSON()
  const { error } = await supabase!.from('push_subscriptions')
    .upsert({ store_id: storeId, endpoint: sub.endpoint, p256dh: j.keys!.p256dh, auth: j.keys!.auth }, { onConflict: 'store_id,endpoint' })
  if (error) throw new Error(error.message)
  return 'ok'
}

export async function desativarAvisos(storeId: string) {
  const sub = await inscricaoAtual()
  if (!sub) return
  const apagado = await supabase!.from('push_subscriptions').delete().eq('store_id', storeId).eq('endpoint', sub.endpoint)
  if (apagado.error) throw new Error(apagado.error.message)
  // só cancela no navegador quando nenhuma outra loja usa este aparelho
  const { data, error } = await supabase!.from('push_subscriptions').select('id').eq('endpoint', sub.endpoint)
  if (!error && !data?.length) await sub.unsubscribe()
}
