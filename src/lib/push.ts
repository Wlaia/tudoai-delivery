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

export async function avisosAtivos(): Promise<boolean> {
  if (!pushDisponivel() || Notification.permission !== 'granted') return false
  return !!(await inscricaoAtual())
}

export async function ativarAvisos(): Promise<'ok' | 'negado'> {
  if ((await Notification.requestPermission()) !== 'granted') return 'negado'
  const reg = await navigator.serviceWorker.ready
  const sub = (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64ParaBytes(CHAVE!) }))
  const j = sub.toJSON()
  const { error } = await supabase!.from('push_subscriptions')
    .upsert({ endpoint: sub.endpoint, p256dh: j.keys!.p256dh, auth: j.keys!.auth }, { onConflict: 'endpoint' })
  if (error) throw new Error(error.message)
  return 'ok'
}

export async function desativarAvisos() {
  const sub = await inscricaoAtual()
  if (!sub) return
  await supabase!.from('push_subscriptions').delete().eq('endpoint', sub.endpoint)
  await sub.unsubscribe()
}
