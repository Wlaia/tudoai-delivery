import { useEffect, useState, type ComponentType, type FormEvent } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { Bell, ChevronLeft, ChevronRight, Clock, MessageCircle, MessageSquareText, Store, ToggleRight, Wallet } from 'lucide-react'
import { useStore } from '@/features/store/StoreContext'
import { rotuloHorario } from '@/lib/horario'
import { MODELOS_PADRAO } from '@/lib/messages'
import { normalizarChavePix } from '@/lib/pix'
import { ativarAvisos, avisosAtivos, desativarAvisos, pushDisponivel } from '@/lib/push'
import { listSettings, listTemplates, saveSetting, saveTemplate, TITULOS_MODELO } from './adminApi'
import { LogoDaLoja } from './LogoDaLoja'
import { Notificacoes } from './Notificacoes'
import { WhatsAppConfig } from './WhatsAppConfig'
import { Carregando, Falha, Titulo } from './ui'
import { useAsync } from './useAsync'

type Valores = Record<string, string>
type Campo = { chave: string; rotulo: string; ajuda?: string; tipo?: string }

const CAMPOS_LOJA: Campo[] = [
  { chave: 'company_name', rotulo: 'Nome da loja' },
  { chave: 'whatsapp', rotulo: 'WhatsApp da loja', ajuda: 'Com 55 e DDD. É o número do botão "Falar no WhatsApp".', tipo: 'tel' },
  { chave: 'instagram', rotulo: 'Instagram', ajuda: 'Sem o @.' },
  { chave: 'address', rotulo: 'Endereço da loja' },
  { chave: 'delivery_eta', rotulo: 'Tempo estimado de entrega', ajuda: 'Ex.: 30–50 min' },
]
const CAMPOS_HORARIO: Campo[] = [
  { chave: 'opens_at', rotulo: 'Abre às', tipo: 'time' },
  { chave: 'closes_at', rotulo: 'Fecha às', tipo: 'time', ajuda: 'Se for depois da meia-noite, informe a hora normalmente.' },
  { chave: 'hours', rotulo: 'Texto do horário', ajuda: 'Como você quer descrever o funcionamento para o cliente.' },
]
const CAMPOS_PIX: Campo[] = [
  { chave: 'pix_key', rotulo: 'Chave Pix' },
  { chave: 'pix_name', rotulo: 'Nome no Pix' },
  { chave: 'pix_city', rotulo: 'Cidade no Pix' },
]

const SECOES: { id: string; titulo: string; Icone: ComponentType<{ size?: number; className?: string }>; resumo: (v: Valores) => string }[] = [
  { id: 'loja', titulo: 'Informações da loja', Icone: Store, resumo: (v) => v.company_name || 'Nome, contato e endereço' },
  { id: 'horarios', titulo: 'Horários', Icone: Clock, resumo: (v) => rotuloHorario(v.opens_at, v.closes_at) || 'Quando a loja aceita pedidos' },
  { id: 'pagamento', titulo: 'Pagamento (Pix)', Icone: Wallet, resumo: (v) => (v.pix_key?.trim() ? 'Chave Pix cadastrada' : 'Chave Pix não cadastrada') },
  { id: 'whatsapp', titulo: 'WhatsApp automático', Icone: MessageCircle, resumo: (v) => (v.whatsapp_auto === 'on' ? 'Ligado' : 'Desligado') },
  { id: 'mensagens', titulo: 'Mensagens', Icone: MessageSquareText, resumo: () => 'Textos enviados aos clientes' },
  { id: 'notificacoes', titulo: 'Notificações', Icone: Bell, resumo: () => 'Avisos neste aparelho e lembretes' },
  {
    id: 'recursos', titulo: 'Recursos da loja', Icone: ToggleRight,
    resumo: (v) => [v.motoboy_ativo === 'on' && 'Motoboys', v.descontos_ativo === 'on' && 'Descontos'].filter(Boolean).join(' e ') || 'Motoboys e descontos desligados',
  },
]

/** Configurações: um índice por assunto e uma tela para cada um. */
export function Config() {
  const { secao } = useParams()
  const { href } = useStore()
  const r = useAsync(listSettings)
  const atual = SECOES.find((s) => s.id === secao)
  if (secao && !atual) return <Navigate to={href('/admin/config')} replace />

  const titulo = atual?.titulo ?? 'Configurações'
  const topo = (
    <>
      <Link to={href(atual ? '/admin/config' : '/admin/mais')} className="-ml-1 inline-flex min-h-[44px] items-center gap-1 font-bold text-suave">
        <ChevronLeft size={18} aria-hidden="true" /> {atual ? 'Configurações' : 'Mais'}
      </Link>
      <Titulo>{titulo}</Titulo>
    </>
  )
  if (r.status === 'loading') return <>{topo}<Carregando /></>
  if (r.status === 'error') return <>{topo}<Falha onRetry={r.recarregar} /></>
  const v = r.data

  return (
    <>
      {topo}
      {!atual && (
        <ul className="divide-y divide-linha overflow-hidden rounded-2xl border border-linha bg-card">
          {SECOES.map(({ id, titulo: t, Icone, resumo }) => (
            <li key={id}>
              <Link to={href(`/admin/config/${id}`)} className="flex min-h-[68px] items-center gap-3 px-4 py-3">
                <Icone size={22} className="shrink-0 text-laranja" />
                <span className="min-w-0 flex-1">
                  <span className="block font-extrabold">{t}</span>
                  <span className="block truncate text-sm text-suave">{resumo(v)}</span>
                </span>
                <ChevronRight size={18} className="shrink-0 text-suave" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {/* a chave reinicia o formulário ao trocar de assunto */}
      {secao === 'loja' && <><LogoDaLoja atual={v.logo} /><Formulario key="loja" campos={CAMPOS_LOJA} valores={v} /></>}
      {secao === 'horarios' && <Formulario key="horarios" campos={CAMPOS_HORARIO} valores={v} nota="Fora do horário o site não aceita pedidos." />}
      {secao === 'pagamento' && <Formulario key="pagamento" campos={CAMPOS_PIX} valores={v} />}
      {secao === 'whatsapp' && <WhatsAppConfig valores={v} />}
      {secao === 'mensagens' && <Modelos />}
      {secao === 'notificacoes' && <><Avisos /><Notificacoes valores={v} /></>}
      {secao === 'recursos' && (
        <div className="space-y-3">
          <Liga chave="motoboy_ativo" ligado={v.motoboy_ativo === 'on'} titulo="Usar motoboys" rota="/admin/motoboys" atalho="Cadastrar e pagar motoboys"
            ajuda="Ao sair para entrega, escolha quem leva e a taxa do bairro soma na conta dele." />
          <Liga chave="descontos_ativo" ligado={v.descontos_ativo === 'on'} titulo="Usar descontos" rota="/admin/cupons" atalho="Criar cupons"
            ajuda="Cupom na sacola e preço promocional nos itens (a promoção é definida no cadastro de cada item)." />
        </div>
      )}
    </>
  )
}

function Formulario({ campos, valores, nota }: { campos: Campo[]; valores: Valores; nota?: string }) {
  const [salvo, setSalvo] = useState(valores)
  const [vals, setVals] = useState<Valores>({})
  const [ocupado, setOcupado] = useState(false)
  const [msg, setMsg] = useState('')
  const v = (k: string) => vals[k] ?? salvo[k] ?? ''
  const mudou = campos.some(({ chave }) => v(chave) !== (salvo[chave] ?? ''))

  const salvar = async (e: FormEvent) => {
    e.preventDefault()
    setOcupado(true); setMsg('')
    try {
      const novos: Valores = {}
      for (const { chave } of campos) {
        if (v(chave) === (salvo[chave] ?? '')) continue
        novos[chave] = chave === 'pix_key' && v(chave).trim() ? normalizarChavePix(v(chave)) : v(chave)
        await saveSetting(chave, novos[chave])
      }
      setSalvo((s) => ({ ...s, ...novos })); setVals({}); setMsg('Salvo!')
    } catch {
      setMsg('Não foi possível salvar.')
    } finally {
      setOcupado(false)
    }
  }

  return (
    <form onSubmit={salvar}>
      {nota && <p className="mb-3 text-suave">{nota}</p>}
      <div className="space-y-4 rounded-2xl border border-linha bg-card p-4">
        {campos.map(({ chave, rotulo, ajuda, tipo }) => (
          <div key={chave}>
            <label htmlFor={`c-${chave}`} className="block font-bold">{rotulo}</label>
            <input id={`c-${chave}`} type={tipo ?? 'text'} className="campo" aria-describedby={ajuda ? `a-${chave}` : undefined}
              value={v(chave)} onChange={(e) => { setVals({ ...vals, [chave]: e.target.value }); setMsg('') }} />
            {ajuda && <p id={`a-${chave}`} className="mt-1 text-sm text-suave">{ajuda}</p>}
            {chave === 'pix_key' && v(chave).trim() && <p className="mt-1 text-sm">Será usada no Pix como <b className="break-all">{normalizarChavePix(v(chave))}</b></p>}
          </div>
        ))}
      </div>
      <button className="btn mt-4 w-full disabled:opacity-50" disabled={!mudou || ocupado}>{ocupado ? 'Salvando…' : 'Salvar'}</button>
      <p role="status" className="mt-2 font-bold">{msg}</p>
    </form>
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
    <section className="rounded-2xl border border-linha bg-card p-4">
      <label className="flex min-h-[44px] items-center gap-3 text-lg font-extrabold">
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

const VARIAVEIS = '{nome} {data} {total} {link} {motivo} — nas automáticas também {loja} {pedido} {situacao} {resumo} {previsao} {pagamento} {endereco} {bairro} {itens}'
const GRUPOS: [string, (chave: string) => boolean][] = [
  ['Enviadas por você', (k) => !k.startsWith('auto_')],
  ['Automáticas do WhatsApp', (k) => k.startsWith('auto_')],
]

/** Uma mensagem por linha; o texto só aparece quando se toca nela. */
function Modelos() {
  const r = useAsync(listTemplates)
  const [salvos, setSalvos] = useState<Valores>({})
  const [edit, setEdit] = useState<Valores>({})
  const [msg, setMsg] = useState('')
  if (r.status === 'loading') return <Carregando />
  if (r.status === 'error') return <Falha onRetry={r.recarregar} />
  const atual = (k: string) => edit[k] ?? salvos[k] ?? r.data[k] ?? MODELOS_PADRAO[k]
  const salvar = async () => {
    try {
      for (const k of Object.keys(edit)) await saveTemplate(k, edit[k])
      setSalvos((s) => ({ ...s, ...edit })); setEdit({}); setMsg('Mensagens salvas!')
    } catch { setMsg('Não foi possível salvar.') }
  }
  return (
    <>
      <p className="text-sm text-suave">Toque em uma mensagem para editar. Variáveis: <code className="break-words">{VARIAVEIS}</code></p>
      {GRUPOS.map(([grupo, doGrupo]) => (
        <section key={grupo} className="mt-5">
          <h2 className="mb-2 text-lg font-extrabold">{grupo}</h2>
          <div className="divide-y divide-linha overflow-hidden rounded-2xl border border-linha bg-card">
            {Object.keys(TITULOS_MODELO).filter(doGrupo).map((k) => {
              const nome = TITULOS_MODELO[k].replace('Automática: ', '')
              return (
                <details key={k}>
                  <summary className="flex min-h-[52px] cursor-pointer items-center justify-between gap-3 px-4 font-bold first-letter:uppercase">
                    <span className="first-letter:uppercase">{nome}</span>
                    {edit[k] !== undefined && <span className="shrink-0 text-xs text-laranja">não salva</span>}
                  </summary>
                  <div className="px-4 pb-4">
                    <label htmlFor={`m-${k}`} className="sr-only">{TITULOS_MODELO[k]}</label>
                    <textarea id={`m-${k}`} rows={5} className="campo" value={atual(k)} onChange={(e) => { setEdit({ ...edit, [k]: e.target.value }); setMsg('') }} />
                  </div>
                </details>
              )
            })}
          </div>
        </section>
      ))}
      {/* acima das abas do painel: salvar fica à mão mesmo com várias mensagens abertas */}
      <div className="sticky bottom-[calc(56px+env(safe-area-inset-bottom))] bg-creme py-3">
        <button className="btn w-full disabled:opacity-50" disabled={!Object.keys(edit).length} onClick={salvar}>Salvar mensagens</button>
        <p role="status" className="font-bold">{msg}</p>
      </div>
    </>
  )
}
