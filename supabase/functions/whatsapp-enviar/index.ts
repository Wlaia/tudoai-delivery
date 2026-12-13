// Envia os avisos da fila whatsapp_outbox pela Evolution API. Chamada só pelo banco (gatilho e agendamento).
// Segredos da função: WHATSAPP_SECRET, EVOLUTION_API_URL, EVOLUTION_API_KEY, SITE_URL.
// SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY já existem no ambiente. Desligue "Verify JWT" ao publicar.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { montarMensagem, montarResumo, nomePagamento, previsao, situacaoDoPedido, type DadosPedido, type TipoAviso } from '../_shared/whatsappMensagem.ts'

interface Aviso { id: string; store_id: string; booking_id: string; kind: TipoAviso; phone: string; created_at?: string }

const env = (k: string) => Deno.env.get(k) ?? ''

Deno.serve(async (req) => {
  if (!env('WHATSAPP_SECRET') || req.headers.get('x-whatsapp-secret') !== env('WHATSAPP_SECRET')) return new Response('forbidden', { status: 403 })
  const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'))
  const { data: avisos, error } = await db.rpc('whatsapp_reservar')
  if (error) return new Response('falha ao reservar', { status: 500 })

  const evolution = env('EVOLUTION_API_URL').replace(/\/$/, '')
  const chave = env('EVOLUTION_API_KEY')
  let enviadas = 0, falhas = 0

  for (const a of (avisos ?? []) as Aviso[]) {
    const concluir = async (erro?: string, definitivo = false) => {
      if (erro === undefined) enviadas++
      else falhas++
      await db.rpc('whatsapp_concluir', erro === undefined
        ? { p_id: a.id, p_ok: true }
        : { p_id: a.id, p_ok: false, p_erro: (chave ? erro.replaceAll(chave, '***') : erro).slice(0, 300), p_definitivo: definitivo })
    }
    try {
      const dados = await lerPedido(db, a)
      if (!dados) { await concluir('pedido não encontrado', true); continue }
      const r = await fetch(`${evolution}/message/sendText/tudoai-${a.store_id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: chave },
        body: JSON.stringify({ number: a.phone, text: montarMensagem(a.kind, dados.modelos, dados.pedido), delay: 1500 }),
        signal: AbortSignal.timeout(20000),
      })
      if (r.ok) { await concluir(); continue }
      const corpo = await r.text()
      // número que não existe no WhatsApp não adianta insistir
      await concluir(`${r.status} ${corpo}`, r.status === 400 && /"exists"\s*:\s*false/.test(corpo))
    } catch (e) {
      await concluir(e instanceof Error ? e.message : String(e))
    }
  }
  return Response.json({ enviadas, falhas })
})

async function lerPedido(db: ReturnType<typeof createClient>, a: Aviso): Promise<{ pedido: DadosPedido; modelos: Record<string, string> } | null> {
  const [p, nome, tempo, modelos] = await Promise.all([
    db.from('bookings').select('*, customers(name), booking_items(name, qty, details), delivery_zones(name), stores(name, slug)').eq('id', a.booking_id).maybeSingle(),
    db.from('settings').select('value').eq('store_id', a.store_id).eq('key', 'company_name').maybeSingle(),
    db.from('settings').select('value').eq('store_id', a.store_id).eq('key', 'delivery_eta').maybeSingle(),
    db.from('message_templates').select('key, body').eq('store_id', a.store_id),
  ])
  if (p.error) throw new Error(p.error.message)
  // deno-lint-ignore no-explicit-any
  const b = p.data as any
  if (!b) return null
  const loja = b.stores
  const pago = Boolean(b.balance_paid || b.deposit_paid)
  const troco = b.payment_method === 'dinheiro' && Number(b.change_for) > 0
    ? `, troco para ${Number(b.change_for).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}` : ''
  const itens = b.booking_items as { name: string; qty: number; details?: string }[]
  const retirada = !b.zone_id
  const tempoLoja = (tempo.data as { value?: string } | null)?.value || '30–50 min'
  // o aviso de aceite entra na fila na hora do aceite; a resposta a quem escreveu usa o horário gravado no pedido
  const aceite = a.kind === 'em_preparo' ? a.created_at : b.status === 'aguardando_sinal' ? b.accepted_at : null
  const aceitoEm = aceite ? new Date(aceite) : null
  const aCaminho = a.kind === 'em_preparo' || b.status === 'pendente' || b.status === 'aguardando_sinal'
  return {
    modelos: Object.fromEntries(((modelos.data ?? []) as { key: string; body: string }[]).map((m) => [m.key, m.body])),
    pedido: {
      cliente: b.customers?.name ?? '',
      loja: (nome.data as { value?: string } | null)?.value || loja.name,
      total: Number(b.total),
      link: `${env('SITE_URL').replace(/\/$/, '')}${loja.slug === 'tudoai' ? '' : `/l/${loja.slug}`}/pedido/${b.token}`,
      motivo: b.decline_reason ?? '',
      endereco: b.address,
      bairro: b.delivery_zones?.name ?? '',
      retirada,
      pagamento: pago ? 'já pago' : nomePagamento(b.payment_method) + troco,
      itens: itens.map((i) => `${i.qty}x ${i.name}${i.details ? ` (${i.details})` : ''}`).join(', '),
      pedido: String(b.token).slice(0, 6).toUpperCase(), // o mesmo número que o painel mostra
      resumo: montarResumo({
        itens, metodo: b.payment_method, pago, troco: Number(b.change_for), retirada, taxa: Number(b.delivery_fee ?? 0),
        endereco: b.address, bairro: b.delivery_zones?.name ?? '', desconto: Number(b.discount ?? 0),
        tempo: aCaminho ? tempoLoja : '', aceitoEm,
      }),
      situacao: situacaoDoPedido(b.status, retirada),
      previsao: retirada ? '' : `Previsão: ${previsao(tempoLoja, aceitoEm)}`,
    },
  }
}
