import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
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
import { Carregando, Falha, Titulo } from './ui'
import { useAsync } from './useAsync'

export function Mais() {
  const { sair } = useAuth()
  const { href } = useStore()
  const link = 'flex min-h-[56px] items-center rounded-festa bg-card p-4 text-lg font-extrabold'
  return (
    <>
      <Titulo>Mais</Titulo>
      <ul className="space-y-3">
        <li><Link className={link} to={href('/admin/clientes')}>👥 Clientes</Link></li>
        <li><Link className={link} to={href('/admin/taxas')}>🛵 Taxas de entrega</Link></li>
        <li><Link className={link} to={href('/admin/pacotes')}>🎁 Pacotes</Link></li>
        <li><Link className={link} to={href('/admin/categorias')}>🏷️ Categorias</Link></li>
        <li><Link className={link} to={href('/admin/lembretes')}>🔔 Lembretes de hoje</Link></li>
        <li><Link className={link} to={href('/admin/financeiro')}>💰 Financeiro</Link></li>
        <li><Link className={link} to={href('/admin/galeria')}>🖼️ Galeria de fotos</Link></li>
        <li><Link className={link} to={href('/admin/depoimentos')}>💬 Depoimentos</Link></li>
        <li><Link className={link} to={href('/admin/config')}>⚙️ Configurações</Link></li>
        <li><button className={`${link} w-full`} onClick={sair}>Sair</button></li>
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
  const card = 'rounded-festa bg-card p-4'
  return (
    <>
      <Titulo>Financeiro</Titulo>
      <div className="grid grid-cols-2 gap-3">
        <div className={card}><p className="text-2xl font-extrabold">{brl(f.sinalRecebido)}</p><p className="font-bold">sinal recebido</p></div>
        <div className={card}><p className="text-2xl font-extrabold">{brl(f.aReceber)}</p><p className="font-bold">saldo a receber</p></div>
        <div className={`${card} col-span-2`}><p className="text-2xl font-extrabold">{brl(f.totalMes)}</p><p className="font-bold">total do mês ({MESES[Number(mes.slice(5)) - 1]})</p></div>
      </div>
      <h2 className="mb-2 mt-6 text-xl font-extrabold">Itens mais alugados</h2>
      {f.maisAlugados.length === 0 ? <p className={card}>Ainda sem dados.</p> : (
        <ol className={`${card} space-y-1`}>{f.maisAlugados.map(([n, q]) => <li key={n} className="flex justify-between"><span>{n}</span><b>{q}×</b></li>)}</ol>
      )}
      <h2 className="mb-2 mt-6 text-xl font-extrabold">Meses mais fortes</h2>
      {f.mesesFortes.length === 0 ? <p className={card}>Ainda sem dados.</p> : (
        <ol className={`${card} space-y-1`}>{f.mesesFortes.map(([m, q]) => <li key={m} className="flex justify-between"><span>{MESES[Number(m) - 1]}</span><b>{q} eventos</b></li>)}</ol>
      )}
      <p className="mt-4 text-sm">Conta só eventos confirmados e realizados.</p>
    </>
  )
}

const CAMPOS: [string, string, string?][] = [
  ['company_name', 'Nome da empresa'], ['whatsapp', 'WhatsApp (com 55 e DDD)'], ['instagram', 'Instagram (sem @)'],
  ['address', 'Endereço'], ['hours', 'Horário de funcionamento'], ['deposit_percent', 'Percentual do sinal (%)', 'number'],
  ['delivery_eta', 'Tempo estimado de entrega (ex.: 30–50 min)'],
  ['deposit_buffet', 'Sinal do buffet (R$), somado ao percentual dos outros itens; 0 desliga', 'number'],
  ['pix_key', 'Chave Pix'], ['pix_name', 'Nome no Pix'], ['pix_city', 'Cidade no Pix'], ['cancel_rules', 'Regras de cancelamento (contrato)'],
]
export function Config() {
  const r = useAsync(listSettings)
  const [vals, setVals] = useState<Record<string, string>>({})
  const [msg, setMsg] = useState('')
  if (r.status === 'loading') return <><Titulo>Configurações</Titulo><Carregando /></>
  if (r.status === 'error') return <Falha onRetry={r.recarregar} />
  const v = (k: string) => vals[k] ?? r.data[k] ?? ''
  const salvar = async () => {
    const pct = Number(v('deposit_percent'))
    if (!(pct >= 0 && pct <= 100)) return setMsg('O percentual do sinal deve ficar entre 0 e 100.')
    if (vals.deposit_buffet !== undefined && !(Number(vals.deposit_buffet) >= 0 && vals.deposit_buffet.trim())) return setMsg('Sinal do buffet: informe um valor (0 desliga).')
    try { for (const [k] of CAMPOS) if (vals[k] !== undefined) await saveSetting(k, k === 'pix_key' && vals[k].trim() ? normalizarChavePix(vals[k]) : vals[k]); setMsg('Salvo!'); r.recarregar() }
    catch { setMsg('Não foi possível salvar.') }
  }
  return (
    <>
      <Titulo>Configurações</Titulo>
      <Avisos />
      <div className="mt-6 space-y-3">
        {CAMPOS.map(([k, rot, tipo]) => (
          <div key={k}><label htmlFor={`c-${k}`} className="block font-bold">{rot}</label>
            {k === 'cancel_rules' ? <textarea id={`c-${k}`} rows={4} className="campo" value={v(k)} onChange={(e) => { setVals({ ...vals, [k]: e.target.value }); setMsg('') }} />
              : <input id={`c-${k}`} type={tipo ?? 'text'} className="campo" value={v(k)} onChange={(e) => { setVals({ ...vals, [k]: e.target.value }); setMsg('') }} />}
          </div>
        ))}
      </div>
      {v('pix_key').trim() && <p className="mt-2 text-sm">A chave será usada no Pix como <b className="break-all">{normalizarChavePix(v('pix_key'))}</b></p>}
      <button className="btn mt-4 w-full" onClick={salvar}>Salvar</button>
      <p role="status" className="mt-2 font-bold">{msg}</p>
      <Notificacoes valores={r.data} />
      <Modelos />
    </>
  )
}

function Avisos() {
  const [ativo, setAtivo] = useState<boolean | null>(null)
  const [msg, setMsg] = useState('')
  useEffect(() => { avisosAtivos().then(setAtivo).catch(() => setAtivo(false)) }, [])
  if (!import.meta.env.VITE_VAPID_PUBLIC_KEY) return <p className="rounded-festa border border-linha bg-card p-4 text-sm text-suave">Para ativar notificações Push com o app fechado, falta configurar a chave <code className="font-mono text-tinta">VITE_VAPID_PUBLIC_KEY</code> e a Edge Function de avisos.</p>
  if (!pushDisponivel()) return <p className="rounded-festa border border-linha bg-card p-4 text-sm">Avisos no celular indisponíveis neste aparelho ou navegador. No iPhone, instale o site na tela inicial primeiro.</p>
  const alternar = async () => {
    try {
      if (ativo) { await desativarAvisos(); setAtivo(false); setMsg('Avisos desligados neste aparelho.') }
      else if ((await ativarAvisos()) === 'ok') { setAtivo(true); setMsg('Pronto! Você será avisada a cada pedido novo.') }
      else setMsg('Permissão negada. Libere as notificações nas configurações do navegador.')
    } catch { setMsg('Não foi possível ativar agora. Tente de novo.') }
  }
  return (
    <section className="rounded-festa bg-card p-4">
      <h2 className="text-xl font-extrabold">Avisos no celular</h2>
      <p className="text-sm">Receba uma notificação quando chegar um pedido novo, mesmo com o painel fechado.</p>
      <button className="btn mt-3 w-full" onClick={alternar} disabled={ativo === null}>{ativo ? 'Desligar avisos neste aparelho' : 'Ativar avisos neste aparelho'}</button>
      <p role="status" className="mt-2 font-bold">{msg}</p>
    </section>
  )
}

const VARIAVEIS = '{nome} {data} {total} {sinal} {pix} {link} {motivo}'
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
      <p className="text-sm">Variáveis: <code>{VARIAVEIS}</code></p>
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
