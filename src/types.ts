export interface Store {
  id: string; slug: string; name: string; segment: string; custom_domain?: string | null
  active: boolean; same_day_order: boolean; min_order: number; free_delivery_from: number
}
export interface Category { id: string; slug: string; name: string; cover?: string | null }
export type PriceMode = 'fixo' | 'pessoas' | 'por_pessoa' | 'tamanho'
export interface PriceRow { label: string; people: number | null; price: number }
export interface ChoiceGroup { name: string; min: number; max: number; per_unit: boolean; options: string[]; extras?: Record<string, number>; max_by_size?: Record<string, number> }
export interface Selection { people?: number; size?: string; choices?: Record<string, string[]> }
export interface Item {
  price_mode?: PriceMode; price_table?: PriceRow[]; min_people?: number | null
  unit_label?: string; min_qty?: number; choice_groups?: ChoiceGroup[]
  id: string; category_id: string; name: string; short_description: string; description: string
  includes: string[]; price: number; price_from: boolean; stock: number; photos: string[]; is_example: boolean
  active: boolean; sort_order: number; featured?: boolean; old_price?: number | null
  promo_price?: number | null; promo_percent?: number | null; promo_until?: string | null
  sector_id?: string | null
}
export interface Pkg {
  id: string; name: string; description: string; price: number; photo: string | null
  featured: boolean; is_example: boolean; active?: boolean; sort_order?: number; sector_id?: string | null
  items: { item_id: string; qty: number }[]
}
export type PrintMode = 'unico' | 'caixa_e_setores' | 'somente_setores'
export interface PrintSector { id: string; name: string; sort_order: number; print_prices: boolean; active: boolean }
export interface Zone { id: string; name: string; city: string; fee: number }
export interface Testimonial { id: string; author: string; body: string }
export interface GalleryPhoto { id: string; path: string }
export interface Catalog {
  categories: Category[]; items: Item[]; packages: Pkg[]; zones: Zone[]
  testimonials: Testimonial[]; settings: Record<string, string>; gallery: GalleryPhoto[]
}
export interface CartLine { kind: 'item' | 'package'; id: string; name: string; price: number; qty: number; key: string; sel?: Selection; details?: string }
export type PaymentMethod = 'pix_maquininha' | 'credito' | 'debito' | 'dinheiro' | 'pix_online'
export type BookingStatus = 'pendente' | 'aguardando_sinal' | 'confirmado' | 'realizado' | 'recusado' | 'cancelado'
export interface BookingView {
  status: BookingStatus; event_date: string; event_time: string; address: string
  total: number; delivery_fee: number; deposit_amount: number; deposit_paid: boolean
  payment_method?: PaymentMethod; change_for?: number | null; delivery_eta?: string | null
  decline_reason: string | null; customer_name: string; pix_key: string | null
  discount?: number; coupon_code?: string | null
  pix_name?: string | null; pix_city?: string | null; txid?: string | null
  items: { name: string; qty: number; unit_price: number; details?: string }[]
}
export interface BookingInput {
  name: string; whatsapp: string; date: string; time: string; address: string
  zoneId: string | null; guests: number | null; notes: string; lines: CartLine[]; honeypot: string
  paymentMethod?: PaymentMethod; changeFor?: number | null
  /** só usados no modo demonstração (no Supabase o banco calcula) */
  demoFee?: number; demoDepositPercent?: number; demoDeposit?: number; demoEta?: string
}
