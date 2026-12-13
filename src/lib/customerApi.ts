import { problemaPin } from './pin'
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
  /** Chave de sessão: o PIN não fica guardado no aparelho. */
  token: string
  orders: CustomerOrder[]
}

const ERROS_CLIENTE: Record<string, string> = {
  nome_invalido: 'Informe seu nome.',
  whatsapp_invalido: 'WhatsApp inválido. Use DDD + número.',
  pin_invalido: 'O PIN precisa ter 6 números.',
  pin_fraco: 'Esse PIN é fácil de adivinhar. Escolha outro.',
  sessao_invalida: 'Sua sessão terminou. Entre de novo.',
  cliente_ja_cadastrado: 'Já existe um cadastro com esse WhatsApp nesta loja. Faça login com seu PIN.',
  credenciais_invalidas: 'Telefone ou PIN incorretos.',
  pin_bloqueado: 'Muitas tentativas erradas. Por segurança, o acesso ficou bloqueado por um tempo (de 15 minutos a 24 horas). Tente mais tarde ou fale com a loja.',
  loja_invalida: 'Loja indisponível.',
}

export function friendlyCustomerError(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e)
  const key = Object.keys(ERROS_CLIENTE).find((k) => m.includes(k))
  return key ? ERROS_CLIENTE[key] : 'Não foi possível concluir agora. Tente novamente.'
}

type Resposta = { error?: string; session?: string; customer: CustomerProfile; orders?: CustomerOrder[] }

/** Os erros de login vêm como dado, para o banco não desfazer a contagem de tentativas. */
const conferir = (r: { data: unknown; error: { message: string } | null }): Resposta => {
  if (r.error) throw new Error(r.error.message)
  const res = r.data as Resposta
  if (res.error) throw new Error(res.error)
  return res
}

const numeros = (orders: CustomerOrder[] = []) => orders.map((o) => ({
  ...o,
  total: Number(o.total),
  delivery_fee: Number(o.delivery_fee),
  change_for: o.change_for != null ? Number(o.change_for) : null,
}))

const chaveDemo = (storeId: string, whatsapp: string) => `demo-customer-${storeId}-${whatsapp.replace(/\D/g, '')}`
const lerDemo = (chave: string) => {
  const raw = localStorage.getItem(chave)
  return raw ? (JSON.parse(raw) as { customer: CustomerProfile; pin: string }) : null
}

export async function loginCustomer(storeId: string, whatsapp: string, pin: string): Promise<{ customer: CustomerProfile; token: string; orders: CustomerOrder[] }> {
  if (!supabase) {
    const salvo = lerDemo(chaveDemo(storeId, whatsapp))
    if (!salvo || salvo.pin !== pin) throw new Error('credenciais_invalidas')
    return { customer: salvo.customer, token: chaveDemo(storeId, whatsapp), orders: [] }
  }
  const res = conferir(await supabase.rpc('login_customer', { p_store: storeId, p_whatsapp: whatsapp, p_pin: pin }))
  return { customer: res.customer, token: res.session!, orders: numeros(res.orders) }
}

export async function customerHistory(storeId: string, token: string): Promise<{ customer: CustomerProfile; orders: CustomerOrder[] }> {
  if (!supabase) {
    const salvo = lerDemo(token)
    if (!salvo) throw new Error('sessao_invalida')
    return { customer: salvo.customer, orders: [] }
  }
  const res = conferir(await supabase.rpc('customer_history', { p_store: storeId, p_session: token }))
  return { customer: res.customer, orders: numeros(res.orders) }
}

export async function logoutCustomer(token: string): Promise<void> {
  if (supabase) await supabase.rpc('logout_customer', { p_session: token })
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
}): Promise<{ customer: CustomerProfile; token: string }> {
  if (!supabase) {
    if (problemaPin(params.pin, params.whatsapp)) throw new Error('pin_fraco')
    const customer: CustomerProfile = {
      id: crypto.randomUUID(),
      name: params.name,
      whatsapp: params.whatsapp.replace(/\D/g, ''),
      zone_id: params.zoneId ?? null,
      address: params.address ?? '',
      numero: params.numero ?? '',
      ref: params.ref ?? '',
    }
    const token = chaveDemo(params.storeId, customer.whatsapp)
    localStorage.setItem(token, JSON.stringify({ customer, pin: params.pin }))
    return { customer, token }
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
  const { session, ...customer } = data as CustomerProfile & { session: string }
  return { customer, token: session }
}
