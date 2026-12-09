import type { BookingStatus } from '@/types'

export const ROTULO: Record<BookingStatus, string> = {
  pendente: 'Pendente', aguardando_sinal: 'Aguardando sinal', confirmado: 'Confirmado',
  realizado: 'Realizado', recusado: 'Recusado', cancelado: 'Cancelado',
}
const COR: Record<BookingStatus, string> = {
  pendente: 'bg-amarelo text-tinta', aguardando_sinal: 'bg-coral text-tinta', confirmado: 'bg-[#2F7D4F] text-white',
  realizado: 'bg-white text-tinta border border-tinta/30', recusado: 'bg-white text-tinta line-through', cancelado: 'bg-white text-tinta line-through',
}
/** Cores dos 3 status ativos (mesmas do selo): amarelo = pendente, coral = aguardando sinal, verde = confirmado. */
export const COR_STATUS = COR
export const Selo = ({ s, pequeno = false }: { s: BookingStatus; pequeno?: boolean }) => (
  <span className={`inline-block shrink-0 rounded-full font-bold ${pequeno ? 'px-2 py-0.5 text-xs' : 'px-3 py-1 text-sm'} ${COR[s]}`}>{ROTULO[s]}</span>
)
export const Titulo = ({ children }: { children: React.ReactNode }) => <h1 className="mb-4 text-2xl font-extrabold">{children}</h1>
export const Falha = ({ onRetry }: { onRetry: () => void }) => (
  <div className="rounded-festa bg-white p-6 text-center"><p className="font-bold">Não conseguimos carregar.</p><button className="btn mt-3" onClick={onRetry}>Tentar de novo</button></div>
)
export const Carregando = () => <div role="status" className="space-y-3">{[0, 1, 2].map((i) => <div key={i} className="h-28 animate-pulse rounded-festa bg-white" />)}<span className="sr-only">Carregando…</span></div>
