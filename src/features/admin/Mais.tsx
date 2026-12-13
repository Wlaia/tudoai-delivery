import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bell, Bike, DollarSign, Image, LogOut, MessageSquare, Package, Settings, Tag, Ticket, Users } from 'lucide-react'
import { useStore } from '@/features/store/StoreContext'
import { MESES } from '@/lib/calendar'
import { computeFinance } from '@/lib/finance'
import { brl, todayISO } from '@/lib/format'
import { MODELOS_PADRAO } from '@/lib/messages'
import { ativarAvisos, avisosAtivos, desativarAvisos, pushDisponivel } from '@/lib/push'
import { listBookings, listSettings, listTemplates, saveSetting, saveTemplate, TITULOS_MODELO } from './adminApi'
import { useAuth } from './AuthContext'
import { normalizarChavePix } from '@/lib/pix'
import { Notificacoes } from './Notificacoes'
import { WhatsAppConfig } from './WhatsAppConfig'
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
        <li><Link className={link} to={href('/admin/clientes')}><Users size={20} className="text-laranja" /> Clientes</Link></li>
        {settings.motoboy_ativo === 'on' && <li><Link className={link} to={href('/admin/motoboys')}><Bike size={20} className="text-laranja" /> Motoboys</Link></li>}
        {settings.descontos_ativo === 'on' && <li><Link className={link} to={href('/admin/cupons')}><Ticket size={20} className="text-laranja" /> Cupons</Link></li>}
        <li><Link className={link} to={href('/admin/taxas')}><Bike size={20} className="text-laranja" /> Taxas de entrega</Link></li>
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

const CAMPOS: [string, string, string?][] = [
  ['company_name', 'Nome da loja'],
  ['whatsapp', 'WhatsApp (com 55 e DDD)'],
  ['instagram', 'Instagram (sem @)'],
  ['address', 'Endereço da loja'],
  ['opens_at', 'Abre às (fora do horário o site não aceita pedidos)', 'time'],
  ['closes_at', 'Fecha às (se for depois da meia-noite, informe a hora normalmente)', 'time'],
  ['hours', 'Horário de funcionamento (texto)'],
  ['delivery_eta', 'Tempo estimado de entrega (ex.: 30–50 min)'],
  ['pix_key', 'Chave Pix'],
  ['pix_name', 'Nome no Pix'],
  ['pix_city', 'Cidade no Pix'],
]

export function Config() {
  const r = useAsync(listSettings)
  const [vals, setVals] = useState<Record<string, string>>({})
  const [msg, setMsg] = useState('')
  if (r.status === 'loading') return <><Titulo>Configurações</Titulo><Carregando /></>
  if (r.status === 'error') return <Falha onRetry={r.recarregar} />
  const v = (k: string) => vals[k] ?? r.data[k] ?? ''
  const salvar = async () => {
    try {
      for (const [k] of CAMPOS) if (vals[k] !== undefined) await saveSetting(k, k === 'pix_key' && vals[k].trim() ? normalizarChavePix(vals[k]) : vals[k])
      setMsg('Salvo!')
      r.recarregar()
    } catch {
      setMsg('Não foi possível salvar.')
    }
  }
  return (
    <>
      <Titulo>Configurações</Titulo>
      <Avisos />
      <div className="mt-6 space-y-3">
        {CAMPOS.map(([k, rot, tipo]) => (
          <div key={k}>
            <label htmlFor={`c-${k}`} className="block font-bold">{rot}</label>
            <input id={`c-${k}`} type={tipo ?? 'text'} className="campo" value={v(k)} onChange={(e) => { setVals({ ...vals, [k]: e.target.value }); setMsg('') }} />
          </div>
        ))}
      </div>
      {v('pix_key').trim() && <p className="mt-2 text-sm">A chave será usada no Pix como <b className="break-all">{normalizarChavePix(v('pix_key'))}</b></p>}
      <button className="btn mt-4 w-full" onClick={salvar}>Salvar</button>
      <p role="status" className="mt-2 font-bold">{msg}</p>
      <Liga chave="motoboy_ativo" ligado={r.data.motoboy_ativo === 'on'} titulo="Usar motoboys" rota="/admin/motoboys" atalho="Cadastrar e pagar motoboys"
        ajuda="Ao sair para entrega, escolha quem leva e a taxa do bairro soma na conta dele." />
      <Liga chave="descontos_ativo" ligado={r.data.descontos_ativo === 'on'} titulo="Usar descontos" rota="/admin/cupons" atalho="Criar cupons"
        ajuda="Cupom na sacola e preço promocional nos itens (a promoção é definida no cadastro de cada item)." />
      <WhatsAppConfig valores={r.data} />
      <Notificacoes valores={r.data} />
      <Modelos />
    </>
  )
}

/** Liga/desliga de um recurso da loja, com atalho para a tela dele. */
function Liga({ chave, ligado, titulo, ajuda, rota, atalho }: { chave: string; ligado: boolean; titulo: string; ajuda: string; rota: string; atalho: string }) {
  const { href } = useStore()
  const [ativo, setAtivo] = useState(ligado)
  const [msg, setMsg] = useState('')
  const mudar = async (novo: boolean) => {
    setAtivo(novo); setMsg('')
    try { await saveSetting(chave, novo ? 'on' : 'off'); setMsg('Salvo!') } catch { setAtivo(!novo); setMsg('Não foi possível salvar.') }
  }
  return (
    <section className="mt-8 rounded-2xl border border-linha bg-card p-4">
      <label className="flex items-center gap-3 text-lg font-extrabold">
        <input type="checkbox" className="h-6 w-6 accent-laranja" checked={ativo} onChange={(e) => void mudar(e.target.checked)} />
        {titulo}
      </label>
      <p className="mt-1 text-sm text-suave">{ajuda}</p>
      {ativo && <Link className="inline-flex min-h-[44px] items-center font-bold underline" to={href(rota)}>{atalho}</Link>}
      <p role="status" className="font-bold">{msg}</p>
    </section>
  )
}

function Avisos() {
  const { store } = useStore()
  const loja = store?.id ?? ''
  const [ativo, setAtivo] = useState<boolean | null>(null)
  const [msg, setMsg] = useState('')
  useEffect(() => { avisosAtivos(loja).then(setAtivo).catch(() => setAtivo(false)) }, [loja])
  if (!import.meta.env.VITE_VAPID_PUBLIC_KEY) return <p className="rounded-2xl border border-linha bg-card p-4 text-sm text-suave">Para ativar notificações Push com o app fechado, configure a chave <code className="font-mono text-tinta">VITE_VAPID_PUBLIC_KEY</code> e a Edge Function de avisos.</p>
  if (!pushDisponivel()) return <p className="rounded-2xl border border-linha bg-card p-4 text-sm">Avisos no celular indisponíveis neste aparelho ou navegador. No iPhone, instale o site na tela inicial primeiro.</p>
  const alternar = async () => {
    try {
      if (ativo) { await desativarAvisos(loja); setAtivo(false); setMsg('Avisos desligados neste aparelho.') }
      else if ((await ativarAvisos(loja)) === 'ok') { setAtivo(true); setMsg('Pronto! Você será avisado a cada pedido novo.') }
      else setMsg('Permissão negada. Libere as notificações nas configurações do navegador.')
    } catch { setMsg('Não foi possível ativar agora. Tente de novo.') }
  }
  return (
    <section className="rounded-2xl border border-linha bg-card p-4">
      <h2 className="text-xl font-extrabold">Avisos no celular</h2>
      <p className="text-sm text-suave">Receba uma notificação quando chegar um pedido novo, mesmo com o painel fechado.</p>
      <button className="btn mt-3 w-full" onClick={alternar} disabled={ativo === null}>{ativo ? 'Desligar avisos neste aparelho' : 'Ativar avisos neste aparelho'}</button>
      <p role="status" className="mt-2 font-bold">{msg}</p>
    </section>
  )
}

const VARIAVEIS = '{nome} {data} {total} {link} {motivo} — nas automáticas também {loja} {pagamento} {endereco} {bairro} {itens}'
function Modelos() {
  const r = useAsync(listTemplates)
  const [edit, setEdit] = useState<Record<string, string>>({})
  const [msg, setMsg] = useState('')
  if (r.status !== 'ok') return null
  const atual = (k: string) => edit[k] ?? r.data[k] ?? MODELOS_PADRAO[k]
  const salvar = async () => {
    try { for (const k of Object.keys(edit)) await saveTemplate(k, edit[k]); setEdit({}); setMsg('Modelos salvos!'); r.recarregar() } catch { setMsg('Não foi possível salvar.') }
  }
  return (
    <section className="mt-8">
      <h2 className="text-xl font-extrabold">Modelos de mensagem</h2>
      <p className="text-sm text-suave">Variáveis: <code>{VARIAVEIS}</code></p>
      <div className="mt-3 space-y-3">
        {Object.keys(TITULOS_MODELO).map((k) => (
          <div key={k}><label htmlFor={`m-${k}`} className="block font-bold">{TITULOS_MODELO[k]}</label>
            <textarea id={`m-${k}`} rows={3} className="campo" value={atual(k)} onChange={(e) => { setEdit({ ...edit, [k]: e.target.value }); setMsg('') }} /></div>
        ))}
      </div>
      <button className="btn mt-3 w-full" onClick={salvar}>Salvar modelos</button>
      <p role="status" className="mt-2 font-bold">{msg}</p>
    </section>
  )
}
