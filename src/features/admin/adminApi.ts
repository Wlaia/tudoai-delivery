import { supabase } from '@/lib/supabase'
import type { BookingStatus, Item } from '@/types'

export interface AdminBooking {
  id: string; token: string; event_date: string; event_time: string; address: string; guests: number | null
  notes: string; internal_notes: string; status: BookingStatus; decline_reason: string | null
  items_total: number; delivery_fee: number; total: number; deposit_amount: number; deposit_paid: boolean
  created_at: string
  customers: { name: string; whatsapp: string }
  booking_items: { name: string; qty: number; unit_price: number }[]
  booking_events?: { to_status: BookingStatus; note: string; created_at: string }[]
}
export interface Blocked { id: string; day: string; item_id: string | null; reason: string }

const db = () => { if (!supabase) throw new Error('Supabase não configurado'); return supabase }
const must = <T,>(r: { data: T | null; error: { message: string } | null }) => { if (r.error) throw new Error(r.error.message); return r.data as T }
const num = (b: AdminBooking): AdminBooking => ({ ...b, items_total: Number(b.items_total), delivery_fee: Number(b.delivery_fee), total: Number(b.total), deposit_amount: Number(b.deposit_amount) })
const SEL = '*, customers(name, whatsapp), booking_items(name, qty, unit_price)'

export const listBookings = async (): Promise<AdminBooking[]> =>
  must(await db().from('bookings').select(SEL).order('event_date')).map(num)

export const getBooking = async (id: string): Promise<AdminBooking> =>
  num(must(await db().from('bookings').select(`${SEL}, booking_events(to_status, note, created_at)`).eq('id', id).single()) as AdminBooking)

export const patchBooking = async (id: string, patch: Partial<AdminBooking> | Record<string, unknown>) =>
  must(await db().from('bookings').update(patch).eq('id', id).select('id'))

export const adminFriendly = (e: unknown) => {
  const m = e instanceof Error ? e.message : String(e)
  const ind = m.match(/indisponivel:(.+)/)
  return ind ? `Não dá para aceitar: "${ind[1].trim()}" já está reservado nessa data.` : 'Não foi possível salvar. Tente de novo.'
}

export const listBlocked = async (): Promise<Blocked[]> => must(await db().from('blocked_dates').select('*').order('day'))
export const addBlocked = async (day: string, item_id: string | null, reason: string) =>
  must(await db().from('blocked_dates').insert({ day, item_id, reason }).select('id'))
export const removeBlocked = async (id: string) => must(await db().from('blocked_dates').delete().eq('id', id).select('id'))

export const listAllItems = async (): Promise<Item[]> =>
  must(await db().from('items').select('*').order('sort_order')).map((i: Item) => ({ ...i, price: Number(i.price) }))
export const saveItem = async (i: Partial<Item> & { id?: string }) => {
  const { id, ...rest } = i
  return id ? must(await db().from('items').update(rest).eq('id', id).select('id'))
            : must(await db().from('items').insert(rest).select('id'))
}
export const deleteItem = async (id: string) => must(await db().from('items').delete().eq('id', id).select('id'))

export async function uploadPhoto(file: File): Promise<string> {
  const ext = (file.name.split('.').pop() ?? 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '')
  const path = `itens/${crypto.randomUUID()}.${ext || 'jpg'}`
  const r = await db().storage.from('fotos').upload(path, file, { contentType: file.type, upsert: false })
  if (r.error) throw new Error(r.error.message)
  return path
}

export const listSettings = async (): Promise<Record<string, string>> =>
  Object.fromEntries(must(await db().from('settings').select('key,value')).map((s: { key: string; value: string }) => [s.key, s.value]))
export const saveSetting = async (key: string, value: string) => must(await db().from('settings').upsert({ key, value }).select('key'))
export const listTemplates = async (): Promise<Record<string, string>> =>
  Object.fromEntries(must(await db().from('message_templates').select('key,body')).map((s: { key: string; body: string }) => [s.key, s.body]))

export const countPending = async (): Promise<number> => {
  const r = await db().from('bookings').select('id', { count: 'exact', head: true }).eq('status', 'pendente')
  if (r.error) throw new Error(r.error.message)
  return r.count ?? 0
}
export const listCategories = async (): Promise<{ id: string; name: string }[]> =>
  must(await db().from('categories').select('id,name').order('sort_order'))
