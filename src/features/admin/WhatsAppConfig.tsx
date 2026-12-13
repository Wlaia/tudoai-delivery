import { useEffect, useState } from 'react'
import { listFalhasWhats, saveSetting, whatsappConexao, type FalhaWhats } from './adminApi'

const MENSAGENS: [string, string][] = [
  ['pedido_recebido', 'Pedido recebido'], ['em_preparo', 'Pedido aceito (em preparo)'], ['saiu_entrega', 'Saiu para entrega / pronto para retirada'],
  ['entregue', 'Pedido entregue'], ['recusado', 'Pedido recusado'], ['cancelado', 'Pedido cancelado'], ['motoboy', 'Entrega para o motoboy'],
]
const INDISPONIVEL = 'Não consegui falar com o servidor do WhatsApp. Tente de novo.'

export function WhatsAppConfig({ valores }: { valores: Record<string, string> }) {
  const [mudou, setMudou] = useState<Record<string, string>>({})
  const [msg, setMsg] = useState('')
  const v = (k: string, padrao: string) => mudou[k] ?? valores[k] ?? padrao
  const ligado = v('whatsapp_auto', 'off') === 'on'

  const gravar = async (k: string, valor: boolean) => {
    const antes = v(k, k === 'whatsapp_auto' ? 'off' : 'on')
    setMudou((m) => ({ ...m, [k]: valor ? 'on' : 'off' })); setMsg('')
    try { await saveSetting(k, valor ? 'on' : 'off'); setMsg('Salvo!') } catch { setMudou((m) => ({ ...m, [k]: antes })); setMsg('Não foi possível salvar.') }
  }

  return (
    <section aria-labelledby="titulo-whatsapp" className="mt-8 rounded-2xl border border-linha bg-card p-4">
      <h2 id="titulo-whatsapp" className="text-xl font-extrabold">WhatsApp automático</h2>
      <label className="mt-2 flex min-h-[44px] items-center gap-3 font-extrabold">
        <input type="checkbox" className="h-6 w-6 shrink-0 accent-laranja" checked={ligado} onChange={(e) => void gravar('whatsapp_auto', e.target.checked)} />
        Avisar clientes pelo WhatsApp
      </label>
      <p className="text-sm text-suave">O cliente recebe uma mensagem do número da loja a cada etapa do pedido.</p>
      {ligado && (
        <>
          <Conexao />
          <ul className="mt-3 divide-y divide-linha">
            {MENSAGENS.map(([k, titulo]) => (
              <li key={k}>
                <label className="flex min-h-[44px] items-center gap-3 font-bold">
                  <input type="checkbox" className="h-6 w-6 shrink-0 accent-laranja" checked={v(`wa_${k}`, 'on') !== 'off'} onChange={(e) => void gravar(`wa_${k}`, e.target.checked)} />
                  {titulo}
                </label>
              </li>
            ))}
          </ul>
          <Falhas />
        </>
      )}
      <p role="status" className="mt-2 font-bold">{msg}</p>
    </section>
  )
}

function Conexao() {
  const [estado, setEstado] = useState<'carregando' | 'conectado' | 'desconectado' | 'erro'>('carregando')
  const [qr, setQr] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [msg, setMsg] = useState('')

  useEffect(() => { whatsappConexao('status').then((r) => setEstado(r.estado)).catch(() => setEstado('erro')) }, [])

  // enquanto o QR está na tela, confere se o celular já leu; desiste em 2 minutos
  useEffect(() => {
    if (!qr) return
    const conferir = setInterval(() => {
      whatsappConexao('status').then((r) => { if (r.estado === 'conectado') { setEstado('conectado'); setQr('') } }).catch(() => {})
    }, 5000)
    const desistir = setTimeout(() => { setQr(''); setMsg('O QR Code venceu. Toque em Conectar de novo.') }, 120000)
    return () => { clearInterval(conferir); clearTimeout(desistir) }
  }, [qr])

  const agir = async (acao: 'conectar' | 'desconectar') => {
    setOcupado(true); setMsg('')
    try {
      const r = await whatsappConexao(acao)
      setEstado(r.estado); setQr(r.qrcode ?? '')
    } catch { setMsg(INDISPONIVEL) } finally { setOcupado(false) }
  }

  return (
    <div className="mt-3 rounded-xl border border-linha p-3">
      <p className="font-extrabold">
        {estado === 'carregando' ? 'Conferindo a conexão…' : estado === 'conectado' ? 'Número conectado ✔' : estado === 'erro' ? INDISPONIVEL : 'Nenhum número conectado.'}
      </p>
      {qr && (
        <>
          <p className="mt-1 text-sm">No celular da loja: WhatsApp → Aparelhos conectados → Conectar um aparelho.</p>
          <img src={qr} alt="QR Code para conectar o WhatsApp da loja" className="mx-auto mt-2 w-64 max-w-full rounded-xl bg-white p-2" />
        </>
      )}
      {estado === 'conectado'
        ? <button type="button" className="btn btn-claro mt-2 w-full" disabled={ocupado} onClick={() => { if (window.confirm('Desconectar o WhatsApp da loja?')) void agir('desconectar') }}>Desconectar</button>
        : <button type="button" className="btn mt-2 w-full" disabled={ocupado || estado === 'carregando'} onClick={() => void agir('conectar')}>Conectar WhatsApp</button>}
      <p className="mt-2 text-sm text-suave">Use o número da loja. O WhatsApp pode bloquear números que enviam muitas mensagens automáticas.</p>
      <p role="status" className="font-bold">{msg}</p>
    </div>
  )
}

function Falhas() {
  const [falhas, setFalhas] = useState<FalhaWhats[]>([])
  useEffect(() => { listFalhasWhats().then(setFalhas).catch(() => {}) }, [])
  if (!falhas.length) return null
  return (
    <div className="mt-3">
      <h3 className="font-extrabold">Mensagens que não saíram</h3>
      <ul className="text-sm">
        {falhas.map((f) => (
          <li key={f.id} className="border-t border-linha py-2">
            <b>{MENSAGENS.find(([k]) => k === f.kind)?.[1] ?? f.kind}</b> para {f.phone} em {new Date(f.created_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
          </li>
        ))}
      </ul>
    </div>
  )
}
