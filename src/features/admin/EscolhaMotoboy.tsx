import { Link } from 'react-router-dom'
import { useStore } from '@/features/store/StoreContext'
import { listCouriers } from './adminApi'
import { useAsync } from './useAsync'

/** Quem vai levar o pedido. `onEscolher(null)` = a própria loja entrega, sem taxa de motoboy. */
export function EscolhaMotoboy({ ocupado, onEscolher, onVoltar }: { ocupado: boolean; onEscolher: (id: string | null) => void; onVoltar: () => void }) {
  const { href } = useStore()
  const r = useAsync(listCouriers)
  const ativos = r.status === 'ok' ? r.data.filter((m) => m.active) : []
  const bt = 'min-h-[44px] w-full rounded-full px-3 text-sm font-bold disabled:opacity-60'
  return (
    <div role="group" aria-label="Quem vai levar" className="w-full space-y-2 rounded-2xl border border-linha bg-card p-3">
      <p className="font-bold">Quem vai levar?</p>
      {r.status === 'loading' && <p role="status" className="text-sm">Carregando…</p>}
      {r.status === 'error' && <button type="button" className="underline" onClick={r.recarregar}>Não carregou. Tentar de novo</button>}
      {ativos.map((m) => (
        <button key={m.id} type="button" disabled={ocupado} className={`${bt} bg-laranja text-white`} onClick={() => onEscolher(m.id)}>{m.name}</button>
      ))}
      {r.status === 'ok' && !ativos.length && (
        <p className="text-sm">Nenhum motoboy ativo. <Link className="font-bold underline" to={href('/admin/motoboys')}>Cadastrar</Link></p>
      )}
      <button type="button" disabled={ocupado} className={`${bt} border border-linha bg-card text-tinta`} onClick={() => onEscolher(null)}>Sem motoboy</button>
      <button type="button" className="min-h-[36px] w-full text-sm font-bold underline" onClick={onVoltar}>Voltar</button>
    </div>
  )
}
