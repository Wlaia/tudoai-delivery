// Conecta, consulta e desconecta o número de WhatsApp de uma loja na Evolution API.
// Chamada pelo painel com o login do admin; a chave da Evolution fica só aqui.
// Com o número aberto, liga o webhook que recebe os pedidos de acompanhamento e guarda o número para o site.
// Segredos da função: EVOLUTION_API_URL, EVOLUTION_API_KEY, WHATSAPP_SECRET.
import { createClient } from 'npm:@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
// menos CPU e nada de conversas guardadas: o app só envia texto
const AJUSTES = { rejectCall: false, msgCall: '', groupsIgnore: true, alwaysOnline: false, readMessages: false, readStatus: false, syncFullHistory: false }
const env = (k: string) => Deno.env.get(k) ?? ''
const json = (corpo: unknown, status = 200) => Response.json(corpo, { status, headers: CORS })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  const Authorization = req.headers.get('Authorization') ?? ''
  if (!Authorization) return json({ erro: 'login' }, 401)
  const db = createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'), { global: { headers: { Authorization } } })
  const { data: { user } } = await db.auth.getUser()
  if (!user) return json({ erro: 'login' }, 401)

  const { store_id, acao } = await req.json().catch(() => ({}))
  if (!store_id || !['status', 'conectar', 'desconectar'].includes(acao)) return json({ erro: 'pedido invalido' }, 400)
  const { data: admin } = await db.rpc('is_store_admin', { p_store: store_id })
  if (admin !== true) return json({ erro: 'sem permissao' }, 403)

  const nome = `tudoai-${store_id}`
  const evolution = (caminho: string, method = 'GET', corpo?: unknown) =>
    fetch(`${env('EVOLUTION_API_URL').replace(/\/$/, '')}${caminho}`, {
      method,
      headers: { 'Content-Type': 'application/json', apikey: env('EVOLUTION_API_KEY') },
      body: corpo ? JSON.stringify(corpo) : undefined,
      signal: AbortSignal.timeout(20000),
    })

  const guardarNumero = async (value: string) => {
    const { error } = await db.from('settings').upsert({ store_id, key: 'whatsapp_conectado', value, is_public: true }, { onConflict: 'store_id,key' })
    if (error) throw new Error(`guardar numero: ${error.message}`)
  }
  const ligarRecebimento = async () => {
    // o endereço público das funções é o mesmo que o banco usa para chamar a de envio
    const servico = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'))
    const { data } = await servico.from('push_config').select('value').eq('key', 'whatsapp_url').maybeSingle()
    const url = (data as { value?: string } | null)?.value?.replace(/whatsapp-enviar\/?$/, 'whatsapp-receber')
    if (!url) throw new Error('push_config sem whatsapp_url')
    const w = await evolution(`/webhook/set/${nome}`, 'POST', { webhook: {
      enabled: true, url, headers: { 'x-whatsapp-secret': env('WHATSAPP_SECRET') }, byEvents: false, base64: false, events: ['MESSAGES_UPSERT'],
    } })
    if (!w.ok) throw new Error(`webhook ${w.status}`)
    const i = await evolution(`/instance/fetchInstances?instanceName=${nome}`)
    if (!i.ok) throw new Error(`instancia ${i.status}`)
    const dono = String((await i.json())?.[0]?.ownerJid ?? '').split(/[:@]/)[0]
    if (dono) await guardarNumero(dono)
  }

  try {
    const r = await evolution(`/instance/connectionState/${nome}`)
    if (!r.ok && r.status !== 404) throw new Error(`estado ${r.status}`)
    const existe = r.ok
    const aberta = existe && (await r.json())?.instance?.state === 'open'

    if (acao === 'desconectar') {
      if (existe) await evolution(`/instance/logout/${nome}`, 'DELETE')
      await guardarNumero('')
      return json({ estado: 'desconectado' })
    }
    if (aberta) {
      await ligarRecebimento()
      return json({ estado: 'conectado' })
    }
    if (acao === 'status') return json({ estado: 'desconectado' })

    let qrcode: string | undefined
    if (!existe) {
      const c = await evolution('/instance/create', 'POST', { instanceName: nome, qrcode: true, integration: 'WHATSAPP-BAILEYS' })
      if (!c.ok) throw new Error(`criar ${c.status}`)
      qrcode = (await c.json())?.qrcode?.base64
      await evolution(`/settings/set/${nome}`, 'POST', AJUSTES).catch(() => {})
    }
    if (!qrcode) {
      const c = await evolution(`/instance/connect/${nome}`)
      if (!c.ok) throw new Error(`conectar ${c.status}`)
      qrcode = (await c.json())?.base64
    }
    if (!qrcode) throw new Error('sem QR Code')
    return json({ estado: 'desconectado', qrcode })
  } catch (e) {
    console.error('whatsapp-conexao:', e instanceof Error ? e.message : e)
    return json({ erro: 'servidor do WhatsApp indisponivel' }, 502)
  }
})
