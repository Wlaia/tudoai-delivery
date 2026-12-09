// Envia o aviso (Web Push) de pré-reserva nova. Chamada só pelo banco (gatilho em bookings).
// Segredos da função: PUSH_SECRET, VAPID_PUBLIC, VAPID_PRIVATE, VAPID_SUBJECT.
// SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY já existem no ambiente. Desligue "Verify JWT" ao publicar.
import webpush from 'npm:web-push@3'
import { createClient } from 'npm:@supabase/supabase-js@2'

Deno.serve(async (req) => {
  if (req.headers.get('x-push-secret') !== Deno.env.get('PUSH_SECRET')) return new Response('forbidden', { status: 403 })
  const { booking_id, name, date } = await req.json()
  webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT')!, Deno.env.get('VAPID_PUBLIC')!, Deno.env.get('VAPID_PRIVATE')!)
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const { data: subs } = await db.from('push_subscriptions').select('*')
  const [y, m, d] = String(date).split('-')
  const payload = JSON.stringify({
    title: 'Nova pré-reserva! 🎉',
    body: `${name || 'Cliente'} pediu para ${d}/${m}/${y}`,
    url: `/admin/pedidos/${booking_id}`,
  })
  let enviados = 0
  for (const s of subs ?? []) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload)
      enviados++
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode
      if (code === 404 || code === 410) await db.from('push_subscriptions').delete().eq('id', s.id)
    }
  }
  return Response.json({ enviados })
})
