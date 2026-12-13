// Webhook da Evolution: chega toda mensagem do número da loja, mas só interessa
// "Quero acompanhar meu pedido nº ABC123". Nada da conversa é guardado.
// Segredos da função: WHATSAPP_SECRET. Desligue "Verify JWT" ao publicar.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { codigoDoPedido } from '../_shared/whatsappMensagem.ts'

const env = (k: string) => Deno.env.get(k) ?? ''
const ignorar = () => Response.json({ ok: true })

Deno.serve(async (req) => {
  if (!env('WHATSAPP_SECRET') || req.headers.get('x-whatsapp-secret') !== env('WHATSAPP_SECRET')) return new Response('forbidden', { status: 403 })
  const corpo = await req.json().catch(() => null)
  const { key, message } = corpo?.data ?? {}
  const loja = /^tudoai-([0-9a-f-]{36})$/i.exec(corpo?.instance ?? '')?.[1]
  if (corpo?.event !== 'messages.upsert' || !loja || !key || key.fromMe || String(key.remoteJid).endsWith('@g.us')) return ignorar()

  const codigo = codigoDoPedido(message?.conversation ?? message?.extendedTextMessage?.text ?? '')
  // o WhatsApp pode identificar a pessoa por "@lid"; o telefone vem então em outro campo
  const jid = [key.remoteJid, key.remoteJidAlt, key.senderPn].find((j) => String(j).endsWith('@s.whatsapp.net'))
  if (!codigo || !jid) return ignorar()

  const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'))
  const { error } = await db.rpc('whatsapp_acompanhar', { p_store: loja, p_codigo: codigo, p_telefone: String(jid).split(/[:@]/)[0] })
  return error ? new Response('falha', { status: 500 }) : ignorar()
})
