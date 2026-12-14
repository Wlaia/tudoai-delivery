import { onlyDigits, todayISO } from '@/lib/format'
import { supabase } from '@/lib/supabase'
import type { BookingStatus, Item, PaymentMethod, Pkg, PrintSector } from '@/types'

export interface AdminBooking {
  id: string; token: string; event_date: string; event_time: string; address: string; guests: number | null
  notes: string; internal_notes: string; status: BookingStatus; decline_reason: string | null
  items_total: number; delivery_fee: number; total: number; deposit_amount: number; deposit_paid: boolean; balance_paid?: boolean
  payment_method?: PaymentMethod; change_for?: number | null
  zone_id?: string | null; courier_id?: string | null; courier_fee?: number | null; courier_paid_at?: string | null
  discount?: number; coupon_id?: string | null; coupon_code?: string | null
  created_at: string
  customers: { name: string; whatsapp: string }
  booking_items: { name: string; qty: number; unit_price: number; item_id: string | null; package_id: string | null; details?: string; sector_name?: string }[]
  booking_events?: { to_status: BookingStatus; note: string; created_at: string }[]
}
export interface Blocked { id: string; day: string; item_id: string | null; reason: string }

let activeStoreId: string | null = null
export const setAdminStoreId = (id: string | null) => { activeStoreId = id }
const sid = () => { if (!activeStoreId) throw new Error('Loja não selecionada'); return activeStoreId }
const db = () => { if (!supabase) throw new Error('Supabase não configurado'); return supabase }
const eqStore = <T>(q: T): T => (activeStoreId ? (q as unknown as { eq: (c: string, v: string) => T }).eq('store_id', activeStoreId) : q)
const must = <T,>(r: { data: T | null; error: { message: string } | null }) => { if (r.error) throw new Error(r.error.message); return r.data as T }
const num = (b: AdminBooking): AdminBooking => ({ ...b, items_total: Number(b.items_total), delivery_fee: Number(b.delivery_fee), total: Number(b.total), deposit_amount: Number(b.deposit_amount), change_for: b.change_for != null ? Number(b.change_for) : null, courier_fee: b.courier_fee != null ? Number(b.courier_fee) : null, discount: Number(b.discount ?? 0) })
const SEL = '*, customers(name, whatsapp), booking_items(name, qty, unit_price, item_id, package_id, details, sector_name), booking_events(to_status, note, created_at)'

export const listBookings = async (): Promise<AdminBooking[]> =>
  must(await eqStore(db().from('bookings').select(SEL)).order('event_date')).map(num)

export const getBooking = async (id: string): Promise<AdminBooking> =>
  num(must(await db().from('bookings').select(SEL).eq('id', id).single()) as AdminBooking)

export const patchBooking = async (id: string, patch: Partial<AdminBooking> | Record<string, unknown>) =>
  must(await db().from('bookings').update(patch).eq('id', id).select('id'))

const ERROS_MOTOBOY: Record<string, string> = {
  motoboy_invalido: 'Esse motoboy não está disponível. Escolha outro.',
  motoboy_sem_entrega: 'Pedido de retirada não usa motoboy.',
  motoboy_pago: 'Essa entrega já foi paga ao motoboy: não dá para trocar.',
}
export const adminFriendly = (e: unknown) => {
  const m = e instanceof Error ? e.message : String(e)
  if (m.includes('coupons_store_id_code_key')) return 'Já existe um cupom com esse código.'
  const moto = Object.keys(ERROS_MOTOBOY).find((k) => m.includes(k))
  if (moto) return ERROS_MOTOBOY[moto]
  const ind = m.match(/indisponivel:(.+)/)
  return ind ? `Não dá para aceitar: "${ind[1].trim()}" já está reservado nessa data.` : 'Não foi possível salvar. Tente de novo.'
}

export const listBlocked = async (): Promise<Blocked[]> => must(await eqStore(db().from('blocked_dates').select('*')).order('day'))
export const addBlocked = async (day: string, item_id: string | null, reason: string) =>
  must(await db().from('blocked_dates').insert({ store_id: sid(), day, item_id, reason }).select('id'))
export const removeBlocked = async (id: string) => must(await db().from('blocked_dates').delete().eq('id', id).select('id'))

export const listAllItems = async (): Promise<Item[]> =>
  must(await eqStore(db().from('items').select('*')).order('sort_order')).map((i: Item) => ({ ...i, price: Number(i.price),
    promo_price: i.promo_price == null ? null : Number(i.promo_price), promo_percent: i.promo_percent == null ? null : Number(i.promo_percent) }))
export const saveItem = async (i: Partial<Item> & { id?: string }) => {
  const { id, ...rest } = i
  return id ? must(await db().from('items').update(rest).eq('id', id).select('id'))
            : must(await db().from('items').insert({ ...rest, store_id: sid() }).select('id'))
}
export const deleteItem = async (id: string) => must(await db().from('items').delete().eq('id', id).select('id'))

export const listAllPackages = async (): Promise<Pkg[]> =>
  must(await eqStore(db().from('packages').select('*, package_items(item_id, qty)')).order('sort_order'))
    .map((p: Pkg & { package_items: Pkg['items'] }) => ({ ...p, price: Number(p.price), items: p.package_items }))
export const setPackageActive = async (id: string, active: boolean) => must(await db().from('packages').update({ active }).eq('id', id).select('id'))
/** Grava o pacote e troca os itens: primeiro entram os novos, só depois saem os que sobraram (falha no meio não esvazia o pacote). */
export const savePackage = async (p: Record<string, unknown> & { id?: string }, items: Pkg['items']) => {
  const { id, ...rest } = p
  const salvo = id ? must(await db().from('packages').update(rest).eq('id', id).select('id').single())
                   : must(await db().from('packages').insert({ ...rest, store_id: sid() }).select('id').single())
  const pid = (salvo as unknown as { id: string }).id
  must(await db().from('package_items').upsert(items.map((i) => ({ package_id: pid, item_id: i.item_id, qty: i.qty }))).select('item_id'))
  must(await db().from('package_items').delete().eq('package_id', pid).not('item_id', 'in', `(${items.map((i) => i.item_id).join(',')})`).select('item_id'))
}
export const deletePackage = async (id: string) => must(await db().from('packages').delete().eq('id', id).select('id'))

export async function uploadPhoto(file: File): Promise<string> {
  const ext = (file.name.split('.').pop() ?? 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '')
  const path = `${sid()}/itens/${crypto.randomUUID()}.${ext || 'jpg'}`
  const r = await db().storage.from('fotos').upload(path, file, { contentType: file.type, upsert: false })
  if (r.error) throw new Error(r.error.message)
  return path
}

export const listSettings = async (): Promise<Record<string, string>> =>
  Object.fromEntries(must(await eqStore(db().from('settings').select('key,value'))).map((s: { key: string; value: string }) => [s.key, s.value]))
// o site do cliente precisa ler o horário: sem is_public a chave nova nasceria escondida
const PUBLICAS = ['opens_at', 'closes_at', 'descontos_ativo', 'whatsapp_auto', 'logo']
export const saveSetting = async (key: string, value: string) => must(await db().from('settings').upsert({ store_id: sid(), key, value, ...(PUBLICAS.includes(key) ? { is_public: true } : {}) }).select('key'))
export const listTemplates = async (): Promise<Record<string, string>> =>
  Object.fromEntries(must(await eqStore(db().from('message_templates').select('key,body'))).map((s: { key: string; body: string }) => [s.key, s.body]))

export interface FalhaWhats { id: string; kind: string; phone: string; last_error: string; created_at: string }
export const listFalhasWhats = async (): Promise<FalhaWhats[]> =>
  must(await eqStore(db().from('whatsapp_outbox').select('id, kind, phone, last_error, created_at')).eq('status', 'erro').order('created_at', { ascending: false }).limit(10))
export const whatsappConexao = async (acao: 'status' | 'conectar' | 'desconectar') => {
  const r = await db().functions.invoke<{ estado: 'conectado' | 'desconectado'; qrcode?: string }>('whatsapp-conexao', { body: { store_id: sid(), acao } })
  if (r.error || !r.data) throw new Error(r.error?.message ?? 'sem resposta')
  return r.data
}

export const countPending = async (): Promise<number> => {
  const r = await eqStore(db().from('bookings').select('id', { count: 'exact', head: true })).eq('status', 'pendente')
  if (r.error) throw new Error(r.error.message)
  return r.count ?? 0
}
export interface CategoriaAdmin { id: string; slug: string; name: string; sort_order: number; active: boolean; cover: string | null; n_itens: number }
export const listCategoriasAdmin = async (): Promise<CategoriaAdmin[]> => {
  const cats = must(await eqStore(db().from('categories').select('id,slug,name,sort_order,active,cover')).order('sort_order').order('name')) as Omit<CategoriaAdmin, 'n_itens'>[]
  const itens = must(await eqStore(db().from('items').select('category_id'))) as { category_id: string }[]
  return cats.map((c) => ({ ...c, n_itens: itens.filter((i) => i.category_id === c.id).length }))
}
export const criarCategoria = async (name: string, slug: string, sort_order: number) =>
  must(await db().from('categories').insert({ store_id: sid(), name, slug, sort_order, active: true }).select('id'))
export const atualizarCategoria = async (id: string, campos: { name?: string; active?: boolean; cover?: string | null }) =>
  must(await db().from('categories').update(campos).eq('id', id).select('id'))
/** Grava a nova ordem: a posição na lista vira o sort_order. */
export const ordenarCategorias = async (idsEmOrdem: string[]) => {
  for (const [n, id] of idsEmOrdem.entries()) must(await db().from('categories').update({ sort_order: (n + 1) * 10 }).eq('id', id).select('id'))
}
export const apagarCategoria = async (id: string) => must(await db().from('categories').delete().eq('id', id).select('id'))

export const listCategories = async (): Promise<{ id: string; name: string }[]> =>
  must(await eqStore(db().from('categories').select('id,name')).order('sort_order'))

/** Grava no histórico que um lembrete foi enviado (some da lista "Lembretes de hoje"). */
export const marcarLembrete = async (b: AdminBooking, marca: string) =>
  must(await db().from('booking_events').insert({ booking_id: b.id, to_status: b.status, note: marca }).select('id'))

export const conteudoPacotes = async (ids: string[]): Promise<Record<string, { name: string; qty: number }[]>> => {
  if (!ids.length) return {}
  const rows = must(await db().from('package_items').select('package_id, qty, items(name)').in('package_id', ids)) as unknown as { package_id: string; qty: number; items: { name: string } | { name: string }[] }[]
  const out: Record<string, { name: string; qty: number }[]> = {}
  for (const r of rows) (out[r.package_id] ??= []).push({ name: (Array.isArray(r.items) ? r.items[0] : r.items).name, qty: r.qty })
  return out
}

export const TITULOS_MODELO: Record<string, string> = {
  confirmacao: 'Confirmação do pedido', pedido_sinal: 'Em produção', pedido_total: 'Saiu para entrega', saldo: 'Cobrança na entrega', recusa: 'Cancelamento / Recusa', lembrete: 'Aviso ao cliente', agradecimento: 'Pós-entrega (agradecimento)',
  auto_acompanhar: 'Automática: resposta a quem acompanha', auto_em_preparo: 'Automática: em preparo', auto_saiu_entrega: 'Automática: saiu para entrega',
  auto_pronto_retirada: 'Automática: pronto para retirada', auto_entregue: 'Automática: entregue', auto_recusado: 'Automática: recusado',
  auto_cancelado: 'Automática: cancelado', auto_motoboy: 'Automática: entrega para o motoboy',
}
export const saveTemplate = async (key: string, body: string) =>
  must(await db().from('message_templates').upsert({ store_id: sid(), key, title: TITULOS_MODELO[key] ?? key, body }).select('key'))

export interface Depoimento { id: string; author: string; body: string; approved: boolean }
export const listTestimonials = async (): Promise<Depoimento[]> => must(await eqStore(db().from('testimonials').select('id,author,body,approved')).order('created_at', { ascending: false }))
export const saveTestimonial = async (t: Partial<Depoimento>) => {
  const { id, ...rest } = t
  return id ? must(await db().from('testimonials').update(rest).eq('id', id).select('id')) : must(await db().from('testimonials').insert({ ...rest, store_id: sid() }).select('id'))
}
export const deleteTestimonial = async (id: string) => must(await db().from('testimonials').delete().eq('id', id).select('id'))

export const listGallery = async (): Promise<{ id: string; path: string }[]> => must(await eqStore(db().from('gallery').select('id,path')).order('created_at', { ascending: false }))
export const addGalleryPhoto = async (path: string) => must(await db().from('gallery').insert({ store_id: sid(), path }).select('id'))
export const deleteGalleryPhoto = async (id: string) => must(await db().from('gallery').delete().eq('id', id).select('id'))

export interface ClienteAdmin {
  id: string; name: string; whatsapp: string; cadastrado: boolean
  default_address: string; default_numero: string; default_ref: string
  n_pedidos: number; total_gasto: number; created_at: string
}

export const listCustomers = async (): Promise<ClienteAdmin[]> => {
  const custs = must(await eqStore(
    db().from('customers').select('id,name,whatsapp,pin_hash,default_address,default_numero,default_ref,created_at'),
  ).order('created_at', { ascending: false })) as {
    id: string; name: string; whatsapp: string; pin_hash: string | null
    default_address: string; default_numero: string; default_ref: string; created_at: string
  }[]
  const books = must(await eqStore(
    db().from('bookings').select('customer_id,total,status'),
  )) as { customer_id: string; total: number; status: string }[]

  const porCliente: Record<string, { n: number; total: number }> = {}
  for (const b of books) {
    if (b.status === 'recusado' || b.status === 'cancelado') continue
    const acc = (porCliente[b.customer_id] ??= { n: 0, total: 0 })
    acc.n += 1
    acc.total += Number(b.total)
  }

  return custs.map((c) => ({
    id: c.id,
    name: c.name,
    whatsapp: c.whatsapp,
    cadastrado: Boolean(c.pin_hash),
    default_address: c.default_address ?? '',
    default_numero: c.default_numero ?? '',
    default_ref: c.default_ref ?? '',
    n_pedidos: porCliente[c.id]?.n ?? 0,
    total_gasto: porCliente[c.id]?.total ?? 0,
    created_at: c.created_at,
  }))
}

export interface ZonaAdmin { id: string; name: string; city: string; fee: number; active: boolean }

export const listZones = async (): Promise<ZonaAdmin[]> =>
  must(await eqStore(db().from('delivery_zones').select('id,name,city,fee,active')).order('city').order('name'))
    .map((z: ZonaAdmin) => ({ ...z, fee: Number(z.fee) }))

export const saveZone = async (z: Partial<ZonaAdmin> & { id?: string }) => {
  const { id, ...rest } = z
  return id
    ? must(await db().from('delivery_zones').update(rest).eq('id', id).select('id'))
    : must(await db().from('delivery_zones').insert({ ...rest, store_id: sid() }).select('id'))
}

export const deleteZone = async (id: string) => must(await db().from('delivery_zones').delete().eq('id', id).select('id'))

export interface Courier { id: string; name: string; whatsapp: string; pix_key: string; active: boolean }
export const listCouriers = async (): Promise<Courier[]> => must(await eqStore(db().from('couriers').select('id,name,whatsapp,pix_key,active')).order('name'))
export const saveCourier = async (c: Partial<Courier>) => {
  const { id, ...rest } = c
  return id ? must(await db().from('couriers').update(rest).eq('id', id).select('id'))
            : must(await db().from('couriers').insert({ ...rest, store_id: sid() }).select('id'))
}
export const deleteCourier = async (id: string) => must(await db().from('couriers').delete().eq('id', id).select('id'))
/** Baixa só as entregas que estavam na tela: uma que chegou depois continua em aberto. */
export const payCourier = async (bookingIds: string[]) =>
  must(await db().from('bookings').update({ courier_paid_at: new Date().toISOString() }).in('id', bookingIds).is('courier_paid_at', null).select('id'))

export interface Coupon {
  id: string; code: string; kind: 'percent' | 'valor'; value: number; min_order: number
  valid_until: string | null; max_uses: number | null; once_per_customer: boolean; active: boolean
}
export const listCoupons = async (): Promise<Coupon[]> =>
  must(await eqStore(db().from('coupons').select('*')).order('created_at', { ascending: false }))
    .map((c: Coupon) => ({ ...c, value: Number(c.value), min_order: Number(c.min_order) }))
export const saveCoupon = async (c: Partial<Coupon>) => {
  const { id, ...rest } = c
  return id ? must(await db().from('coupons').update(rest).eq('id', id).select('id'))
            : must(await db().from('coupons').insert({ ...rest, store_id: sid() }).select('id'))
}
export const deleteCoupon = async (id: string) => must(await db().from('coupons').delete().eq('id', id).select('id'))

export const listPrintSectors = async (): Promise<PrintSector[]> =>
  must(await eqStore(db().from('print_sectors').select('id,name,sort_order,print_prices,active')).order('sort_order').order('name'))

export const savePrintSector = async (s: Partial<PrintSector> & { id?: string }) => {
  const { id, ...rest } = s
  return id
    ? must(await db().from('print_sectors').update(rest).eq('id', id).select('id'))
    : must(await db().from('print_sectors').insert({ ...rest, store_id: sid() }).select('id'))
}

export const deletePrintSector = async (id: string) =>
  must(await db().from('print_sectors').delete().eq('id', id).select('id'))

export interface PdvOrderInput {
  customerId?: string
  name: string
  whatsapp: string
  mode: 'balcao' | 'delivery'
  address: string
  rawAddress?: string
  rawNumero?: string
  rawRef?: string
  zoneId: string | null
  deliveryFee: number
  discount: number
  notes: string
  paymentMethod: PaymentMethod
  changeFor: number | null
  paid: boolean
  status: BookingStatus
  items: { item_id: string | null; package_id: string | null; name: string; qty: number; unit_price: number; details?: string }[]
}

export async function createPdvOrder(input: PdvOrderInput): Promise<AdminBooking> {
  const storeId = sid()
  const digits = onlyDigits(input.whatsapp)
  const cleanName = (input.name.trim() || 'Consumidor balcão').slice(0, 120)
  const cleanWa = digits || '00000000000'

  let customerId = input.customerId
  if (!customerId && digits.length >= 8) {
    const existing = await db()
      .from('customers')
      .select('id, whatsapp')
      .eq('store_id', storeId)
    if (!existing.error && existing.data) {
      const match = (existing.data as { id: string; whatsapp: string }[]).find((c) => {
        const d = onlyDigits(c.whatsapp)
        return d === digits || d.endsWith(digits) || digits.endsWith(d)
      })
      if (match) customerId = match.id
    }
  }

  const addrPatch = input.mode === 'delivery' && input.rawAddress?.trim()
    ? {
        default_address: input.rawAddress.trim().slice(0, 200),
        default_numero: (input.rawNumero ?? '').trim().slice(0, 20),
        default_ref: (input.rawRef ?? '').trim().slice(0, 120),
      }
    : {}

  if (customerId) {
    await db().from('customers').update({ name: cleanName, ...addrPatch }).eq('id', customerId)
  } else {
    const created = must(await db().from('customers').insert({
      store_id: storeId,
      name: cleanName,
      whatsapp: cleanWa,
      ...addrPatch,
    }).select('id').single()) as { id: string }
    customerId = created.id
  }

  const now = new Date()
  const eventTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  const itemsTotal = Math.round(input.items.reduce((s, i) => s + i.unit_price * i.qty, 0) * 100) / 100
  const fee = input.mode === 'delivery' ? Math.max(0, input.deliveryFee) : 0
  const discount = Math.max(0, input.discount)
  const total = Math.max(0, Math.round((itemsTotal + fee - discount) * 100) / 100)
  const token = crypto.randomUUID().replace(/-/g, '') + crypto.randomUUID().replace(/-/g, '')

  const booking = must(await db().from('bookings').insert({
    store_id: storeId,
    token,
    customer_id: customerId,
    event_date: todayISO(),
    event_time: eventTime,
    address: input.mode === 'balcao' ? 'Retirada no balcão' : input.address.trim().slice(0, 300),
    zone_id: input.mode === 'delivery' ? input.zoneId : null,
    notes: input.notes.trim().slice(0, 1000),
    status: input.status,
    items_total: itemsTotal,
    delivery_fee: fee,
    discount,
    total,
    deposit_amount: total,
    deposit_paid: input.paid,
    balance_paid: input.paid,
    payment_method: input.paymentMethod,
    change_for: input.paymentMethod === 'dinheiro' && input.changeFor && input.changeFor > 0 ? input.changeFor : null,
  }).select('id').single()) as { id: string }

  must(await db().from('booking_items').insert(
    input.items.map((i) => ({
      booking_id: booking.id,
      item_id: i.item_id,
      package_id: i.package_id,
      name: i.name,
      qty: i.qty,
      unit_price: i.unit_price,
      details: i.details ?? '',
    })),
  ).select('id'))

  await db().from('booking_events').insert({
    booking_id: booking.id,
    to_status: input.status,
    note: input.mode === 'balcao' ? 'Venda no balcão (PDV)' : 'Pedido lançado via PDV (WhatsApp)',
  })

  return getBooking(booking.id)
}
