import { Link } from 'react-router-dom'
import { Bell, Bike, DollarSign, Image, LogOut, MessageSquare, Package, Printer, Settings, ShoppingBag, Tag, Ticket, Users } from 'lucide-react'
import { useStore } from '@/features/store/StoreContext'
import { MESES } from '@/lib/calendar'
import { computeFinance } from '@/lib/finance'
import { brl, todayISO } from '@/lib/format'
import { listBookings } from './adminApi'
import { useAuth } from './AuthContext'
import { Carregando, Falha, Titulo } from './ui'
import { useAsync } from './useAsync'
import { useConfig } from './useConfig'

export function Mais() {
  const { sair } = useAuth()
  const { href } = useStore()
  const { settings } = useConfig()
  const link = 'flex min-h-[54px] items-center gap-3 rounded-2xl border border-linha bg-card px-4 py-3 text-base font-extrabold'
  return (
    <>
      <Titulo>Mais</Titulo>
      <ul className="space-y-2.5">
        <li><Link className={link} to={href('/admin/pdv')}><ShoppingBag size={20} className="text-laranja" /> PDV · Balcão e WhatsApp</Link></li>
        <li><Link className={link} to={href('/admin/clientes')}><Users size={20} className="text-laranja" /> Clientes</Link></li>
        {settings.motoboy_ativo === 'on' && <li><Link className={link} to={href('/admin/motoboys')}><Bike size={20} className="text-laranja" /> Motoboys</Link></li>}
        {settings.descontos_ativo === 'on' && <li><Link className={link} to={href('/admin/cupons')}><Ticket size={20} className="text-laranja" /> Cupons</Link></li>}
        <li><Link className={link} to={href('/admin/taxas')}><Bike size={20} className="text-laranja" /> Taxas de entrega</Link></li>
        <li><Link className={link} to={href('/admin/setores')}><Printer size={20} className="text-laranja" /> Setores de impressão</Link></li>
        <li><Link className={link} to={href('/admin/pacotes')}><Package size={20} className="text-laranja" /> Combos e pacotes</Link></li>
        <li><Link className={link} to={href('/admin/categorias')}><Tag size={20} className="text-laranja" /> Categorias</Link></li>
        <li><Link className={link} to={href('/admin/lembretes')}><Bell size={20} className="text-laranja" /> Lembretes de hoje</Link></li>
        <li><Link className={link} to={href('/admin/financeiro')}><DollarSign size={20} className="text-laranja" /> Financeiro</Link></li>
        <li><Link className={link} to={href('/admin/galeria')}><Image size={20} className="text-laranja" /> Galeria de fotos</Link></li>
        <li><Link className={link} to={href('/admin/depoimentos')}><MessageSquare size={20} className="text-laranja" /> Depoimentos</Link></li>
        <li><Link className={link} to={href('/admin/config')}><Settings size={20} className="text-laranja" /> Configurações</Link></li>
        <li><button className={`${link} w-full text-coral`} onClick={sair}><LogOut size={20} /> Sair</button></li>
      </ul>
    </>
  )
}

export function Financeiro() {
  const r = useAsync(listBookings)
  if (r.status === 'loading') return <><Titulo>Financeiro</Titulo><Carregando /></>
  if (r.status === 'error') return <Falha onRetry={r.recarregar} />
  const mes = todayISO().slice(0, 7)
  const f = computeFinance(r.data.map((b) => ({ ...b, items: b.booking_items })), mes)
  const card = 'rounded-2xl border border-linha bg-card p-4'
  return (
    <>
      <Titulo>Financeiro</Titulo>
      <div className="grid grid-cols-2 gap-3">
        <div className={card}><p className="text-2xl font-extrabold">{brl(f.sinalRecebido)}</p><p className="text-sm font-bold text-suave">recebido (baixado)</p></div>
        <div className={card}><p className="text-2xl font-extrabold">{brl(f.aReceber)}</p><p className="text-sm font-bold text-suave">a receber</p></div>
        <div className={`${card} col-span-2`}><p className="text-2xl font-extrabold">{brl(f.totalMes)}</p><p className="text-sm font-bold text-suave">total em {MESES[Number(mes.slice(5)) - 1]}</p></div>
      </div>
      <h2 className="mb-2 mt-6 text-xl font-extrabold">Itens mais pedidos</h2>
      {f.maisAlugados.length === 0 ? <p className={card}>Ainda sem dados.</p> : (
        <ol className={`${card} space-y-1`}>{f.maisAlugados.map(([n, q]) => <li key={n} className="flex justify-between"><span>{n}</span><b>{q}×</b></li>)}</ol>
      )}
      <h2 className="mb-2 mt-6 text-xl font-extrabold">Meses mais fortes</h2>
      {f.mesesFortes.length === 0 ? <p className={card}>Ainda sem dados.</p> : (
        <ol className={`${card} space-y-1`}>{f.mesesFortes.map(([m, q]) => <li key={m} className="flex justify-between"><span>{MESES[Number(m) - 1]}</span><b>{q} pedidos</b></li>)}</ol>
      )}
      <p className="mt-4 text-sm text-suave">Considera pedidos em entrega e entregues.</p>
    </>
  )
}
