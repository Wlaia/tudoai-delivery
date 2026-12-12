import { supabase } from './supabase'
import type { BookingStatus, PaymentMethod } from '@/types'

export interface CustomerProfile {
  id: string
  name: string
  whatsapp: string
  zone_id: string | null
  address: string
  numero: string
  ref: string
}

export interface CustomerOrder {
  token: string
  status: BookingStatus
  event_date: string
  event_time: string
  address: string
  total: number
  delivery_fee: number
  payment_method?: PaymentMethod
  change_for?: number | null
  created_at: string
  items: { name: string; qty: number; unit_price: number; details?: string }[]
}

export interface CustomerSession {
  customer: CustomerProfile
  pin: string
  orders: CustomerOrder[]
}

const ERROS_CLIENTE: Record<string, string> = {
  nome_invalido: 'Informe seu nome.',
  whatsapp_invalido: 'WhatsApp inválido. Use DDD + número.',
  pin_invalido: 'O PIN deve ter de 4 a 6 números.',
  cliente_ja_cadastrado: 'Já existe um cadastro com esse WhatsApp nesta loja. Faça login com seu PIN.',
  credenciais_invalidas: 'Telefone ou PIN incorretos.',
  loja_invalida: 'Loja indisponível.',
}

export function friendlyCustomerError(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e)
  const key = Object.keys(ERROS_CLIENTE).find((k) => m.includes(k))
  return key ? ERROS_CLIENTE[key] : 'Não foi possível concluir agora. Tente novamente.'
}

export async function loginCustomer(storeId: string, whatsapp: string, pin: string): Promise<{ customer: CustomerProfile; orders: CustomerOrder[] }> {
  if (!supabase) {
    const raw = localStorage.getItem(`demo-customer-${storeId}-${whatsapp.replace(/\D/g, '')}`)
    if (!raw) throw new Error('credenciais_invalidas')
    const parsed = JSON.parse(raw) as { customer: CustomerProfile; pin: string }
    if (parsed.pin !== pin) throw new Error('credenciais_invalidas')
    return { customer: parsed.customer, orders: [] }
  }
  const { data, error } = await supabase.rpc('login_customer', {
    p_store: storeId,
    p_whatsapp: whatsapp,
    p_pin: pin,
  })
  if (error) throw new Error(error.message)
  const res = data as { customer: CustomerProfile; orders: CustomerOrder[] }
  return {
    customer: res.customer,
    orders: (res.orders ?? []).map((o) => ({
      ...o,
      total: Number(o.total),
      delivery_fee: Number(o.delivery_fee),
      change_for: o.change_for != null ? Number(o.change_for) : null,
    })),
  }
}

export async function registerCustomer(params: {
  storeId: string
  name: string
  whatsapp: string
  pin: string
  zoneId?: string | null
  address?: string
  numero?: string
  ref?: string
}): Promise<CustomerProfile> {
  if (!supabase) {
    const customer: CustomerProfile = {
      id: crypto.randomUUID(),
      name: params.name,
      whatsapp: params.whatsapp.replace(/\D/g, ''),
      zone_id: params.zoneId ?? null,
      address: params.address ?? '',
      numero: params.numero ?? '',
      ref: params.ref ?? '',
    }
    localStorage.setItem(`demo-customer-${params.storeId}-${customer.whatsapp}`, JSON.stringify({ customer, pin: params.pin }))
    return customer
  }
  const { data, error } = await supabase.rpc('register_customer', {
    p_store: params.storeId,
    p_name: params.name,
    p_whatsapp: params.whatsapp,
    p_pin: params.pin,
    p_zone: params.zoneId || null,
    p_address: params.address ?? '',
    p_numero: params.numero ?? '',
    p_ref: params.ref ?? '',
  })
  if (error) throw new Error(error.message)
  return data as CustomerProfile
}
