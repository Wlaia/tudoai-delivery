import { supabase } from './supabase'
import { demoCatalog } from './demoData'
import { comLimite } from './limite'
import { todayISO } from './format'
import { aplicarPromocao } from './promocao'
import type { BookingInput, BookingView, Catalog, Item, Pkg } from '@/types'

export const isDemo = !supabase

const must = <T>(r: { data: T | null; error: { message: string } | null }): T => {
  if (r.error) throw new Error(r.error.message)
  return r.data as T
}

export async function loadCatalog(storeId?: string): Promise<Catalog> {
  if (!supabase) return demoCatalog
  const eqStore = <T>(q: T): T => (storeId ? (q as unknown as { eq: (c: string, v: string) => T }).eq('store_id', storeId) : q)
  const [cats, items, pkgs, zones, tests, sets, fotos] = await Promise.all([
    eqStore(supabase.from('categories').select('id,slug,name,cover')).order('sort_order'),
    eqStore(supabase.from('items').select('*')).order('sort_order'),
    eqStore(supabase.from('packages').select('*, package_items(item_id, qty)')).order('sort_order'),
    eqStore(supabase.from('delivery_zones').select('id,name,city,fee')).order('city').order('name'),
    eqStore(supabase.from('testimonials').select('id,author,body')).order('created_at', { ascending: false }),
    eqStore(supabase.from('settings').select('key,value')),
    eqStore(supabase.from('gallery').select('id,path')).order('created_at', { ascending: false }),
  ])
  const categorias = must(cats) as Catalog['categories']
  const visiveis = new Set(categorias.map((c) => c.id)) // categoria oculta some do site (RLS) e leva os itens junto
  const settings: Record<string, string> = Object.fromEntries(must(sets).map((s: { key: string; value: string }) => [s.key, s.value]))
  const hoje = todayISO()
  const vitrine = (i: Item) => aplicarPromocao({ ...i, price: Number(i.price), promo_price: i.promo_price == null ? null : Number(i.promo_price),
    promo_percent: i.promo_percent == null ? null : Number(i.promo_percent) }, settings.descontos_ativo === 'on', hoje)
  return {
    categories: categorias,
    items: must(items).filter((i: Item) => visiveis.has(i.category_id)).map(vitrine),
    packages: must(pkgs).map((p: Pkg & { package_items: Pkg['items'] }) => ({ ...p, price: Number(p.price), items: p.package_items })),
    zones: must(zones).map((z) => ({ ...z, fee: Number(z.fee) })),
    testimonials: must(tests),
    gallery: must(fotos),
    settings,
  }
}

/** item_id -> unidades livres na data */
export async function loadAvailability(date: string, catalog: Catalog, storeId?: string): Promise<Record<string, number>> {
  if (!supabase) return Object.fromEntries(catalog.items.map((i) => [i.id, i.stock]))
  const rows = must(await supabase.rpc('availability_for_date', { p_day: date, ...(storeId ? { p_store: storeId } : {}) })) as { item_id: string; available: number }[]
  return Object.fromEntries(rows.map((r) => [r.item_id, r.available]))
}

const ERROS: Record<string, string> = {
  muitos_pedidos: 'Muitos pedidos seguidos. Aguarde alguns minutos ou chame a loja no WhatsApp.',
  http_429: 'Muitos pedidos seguidos. Aguarde alguns minutos ou chame a loja no WhatsApp.',
  pedido_grande: 'Seu pedido tem itens demais de uma vez. Divida em dois pedidos.',
  cupom_invalido: 'Esse cupom não existe ou não está mais valendo.', cupom_minimo: 'O pedido ainda não atingiu o mínimo deste cupom.',
  cupom_esgotado: 'Esse cupom já atingiu o limite de usos.', cupom_usado: 'Esse cupom vale uma vez por cliente e já foi usado.',
  nome_invalido: 'Informe seu nome.', whatsapp_invalido: 'WhatsApp inválido. Use DDD + número.',
  data_invalida: 'Escolha uma data válida.', endereco_invalido: 'Informe o endereço de entrega ou o bairro.',
  pedido_vazio: 'Seu pedido está vazio.', bairro_invalido: 'Bairro/cidade inválido.',
  quantidade_invalida: 'Quantidade inválida.',
  quantidade_minima: 'A quantidade está abaixo do mínimo. Ajuste o seu pedido.',
  pedido_minimo: 'O pedido está abaixo do valor mínimo desta loja.',
  loja_invalida: 'Esta loja não está disponível no momento.',
  loja_fechada: 'A loja está fechada agora e não está recebendo pedidos',
  pessoas_invalidas: 'O número de pessoas não é atendido. Remova o item e adicione de novo.',
  tamanho_invalido: 'Esse tamanho não está mais disponível. Remova o item e adicione de novo.',
  escolha_invalida: 'Remova o item e adicione de novo para escolher as opções.',
}
export const friendlyError = (e: unknown) => {
  const m = e instanceof Error ? e.message : String(e)
  const ind = m.match(/indisponivel:(.+)/)
  if (ind) return `"${ind[1].trim()}" não está mais disponível nessa data. Escolha outra data ou remova o item.`
  if (m.includes('tempo_esgotado')) return 'A conexão do aparelho não respondeu (código T20). Seus dados continuam aqui: toque em "Enviar pedido" de novo.'
  const key = Object.keys(ERROS).find((k) => m.includes(k))
  return key ? ERROS[key] : `Não foi possível enviar agora. Tente novamente ou chame no WhatsApp. (código: ${m.slice(0, 60)})`
}

/** Prévia do desconto na sacola. O valor que vale é o que o banco calcular no pedido. */
export async function simularCupom(storeId: string, codigo: string, itens: number): Promise<{ codigo: string; desconto: number }> {
  if (!supabase) throw new Error('cupom_invalido')
  const r = must(await supabase.rpc('simular_cupom', { p_store: storeId, p_code: codigo, p_itens: itens })) as { codigo: string; desconto: number }
  return { codigo: r.codigo, desconto: Number(r.desconto) }
}

export async function createBooking(b: BookingInput & {
  coupon?: string; storeId?: string; pin?: string; savePin?: boolean; session?: string; rawAddress?: string; rawNumero?: string; rawRef?: string
}): Promise<string> {
  const items = b.lines.map((l) => (l.kind === 'item' ? { item_id: l.id, qty: l.qty, ...l.sel } : { package_id: l.id, qty: l.qty }))
  if (!supabase) { // modo demonstração: guarda só neste navegador
    const token = crypto.randomUUID().replace(/-/g, '')
    const fee = b.demoFee ?? 0
    const total = b.lines.reduce((s, l) => s + l.price * l.qty, 0) + fee
    const view: BookingView = { status: 'pendente', event_date: b.date, event_time: b.time, address: b.address,
      total, delivery_fee: fee, deposit_amount: b.demoDeposit ?? Math.round(total * (b.demoDepositPercent ?? 30)) / 100, deposit_paid: false,
      payment_method: b.paymentMethod ?? 'pix_maquininha', change_for: b.changeFor ?? null, delivery_eta: b.demoEta ?? '30–50 min',
      decline_reason: null, customer_name: b.name, pix_key: null, items: b.lines.map((l) => ({ name: l.name, qty: l.qty, unit_price: l.price, details: l.details })) }
    localStorage.setItem(`demo-booking-${token}`, JSON.stringify(view))
    return token
  }
  // fetch direto (sem a biblioteca) e, no site publicado, pelo próprio domínio: o nginx repassa ao banco.
  const pelo_site = import.meta.env.VITE_ENVIO_PELO_SITE === 'true'
  const url = pelo_site ? '/envio/pedido' : `${import.meta.env.VITE_SUPABASE_URL}/rest/v1/rpc/create_booking`
  const resp = await comLimite((signal) => fetch(url, {
    method: 'POST', signal, cache: 'no-store',
    headers: { apikey: import.meta.env.VITE_SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      p_name: b.name, p_whatsapp: b.whatsapp, p_date: b.date, p_time: b.time, p_address: b.address,
      p_zone: b.zoneId, p_guests: b.guests, p_notes: b.notes, p_items: items, p_honeypot: b.honeypot,
      ...(b.storeId ? { p_store: b.storeId } : {}),
      p_payment_method: b.paymentMethod ?? 'pix_maquininha',
      p_change_for: b.paymentMethod === 'dinheiro' && b.changeFor && b.changeFor > 0 ? b.changeFor : null,
      ...(b.pin ? { p_pin: b.pin } : {}),
      ...(b.savePin ? { p_save_pin: true } : {}),
      ...(b.session ? { p_session: b.session } : {}),
      ...(b.coupon ? { p_coupon: b.coupon } : {}),
      ...(b.rawAddress ? { p_raw_address: b.rawAddress } : {}),
      ...(b.rawNumero ? { p_raw_numero: b.rawNumero } : {}),
      ...(b.rawRef ? { p_raw_ref: b.rawRef } : {}),
    }),
  }).then(async (r) => ({ ok: r.ok, status: r.status, dados: await r.json().catch(() => null) })), 20000)
  if (!resp.ok) throw new Error(resp.dados?.message ?? `http_${resp.status}`)
  if (typeof resp.dados !== 'string') throw new Error(`resposta_estranha_${resp.status}`)
  return resp.dados
}

export async function loadBooking(token: string): Promise<BookingView | null> {
  if (!supabase) {
    const raw = localStorage.getItem(`demo-booking-${token}`)
    return raw ? JSON.parse(raw) : null
  }
  const v = must(await supabase.rpc('get_booking_by_token', { p_token: token })) as BookingView | null
  return v ? { ...v, total: Number(v.total), delivery_fee: Number(v.delivery_fee), deposit_amount: Number(v.deposit_amount), discount: Number(v.discount ?? 0) } : null
}

export function photoUrl(path: string | null | undefined): string | null {
  if (!path) return null
  if (/^https?:/.test(path) || path.startsWith('/')) return path
  return supabase ? supabase.storage.from('fotos').getPublicUrl(path).data.publicUrl : null
}
