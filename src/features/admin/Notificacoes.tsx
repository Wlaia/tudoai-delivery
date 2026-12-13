import { useState } from 'react'
import { saveSetting } from './adminApi'

// chave, título, explicação, texto do campo de dias, padrão
const AVISOS: [string, string, string, string?, number?][] = [
  ['nova', 'Novo pedido', 'Na hora em que o cliente envia o pedido.'],
  ['sem_resposta', 'Pedido sem resposta', 'Quando você ainda não aceitou nem recusou.', 'Dias depois do pedido', 1],
  ['sinal', 'Cobrar pagamento', 'Quando o pedido foi aceito e o pagamento não foi baixado.', 'Dias depois de aceitar', 2],
  ['saldo', 'Cobrar o saldo', 'Se o saldo ainda não foi marcado como recebido.', 'Dias antes da entrega', 1],
  ['vespera', 'Entrega amanhã', 'Na véspera, com horário e endereço.'],
  ['pos', 'Agradecer o pedido', 'Para agradecer e pedir um depoimento.', 'Dias depois da entrega', 1],
]

export function Notificacoes({ valores }: { valores: Record<string, string> }) {
  const [mudou, setMudou] = useState<Record<string, string>>({})
  const [salvando, setSalvando] = useState(false)
  const [msg, setMsg] = useState('')
  const v = (k: string, padrao: string) => mudou[k] ?? valores[k] ?? padrao
  const todasLigadas = AVISOS.every(([k]) => v(`notif_${k}`, 'on') !== 'off')

  const gravar = async (k: string, valor: string) => {
    setMudou((m) => ({ ...m, [k]: valor })); setMsg('')
    try { await saveSetting(k, valor); setMsg('Salvo!') } catch { setMsg('Não foi possível salvar.') }
  }

  const alternarTodas = async () => {
    const novo = todasLigadas ? 'off' : 'on'
    setSalvando(true); setMsg('')
    const patch = Object.fromEntries(AVISOS.map(([k]) => [`notif_${k}`, novo]))
    setMudou((m) => ({ ...m, ...patch }))
    try {
      for (const [k] of AVISOS) await saveSetting(`notif_${k}`, novo)
      setMsg(novo === 'on' ? 'Todas as notificações ativadas!' : 'Todas as notificações desativadas.')
    } catch {
      setMsg('Não foi possível salvar.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <section aria-labelledby="titulo-notificacoes" className="mt-3 rounded-2xl border border-linha bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="titulo-notificacoes" className="text-xl font-extrabold">Lembretes</h2>
        <button
          type="button"
          disabled={salvando}
          onClick={() => void alternarTodas()}
          className="min-h-[38px] rounded-full border border-linha bg-creme px-3.5 text-xs font-extrabold text-tinta transition hover:border-laranja disabled:opacity-50"
        >
          {todasLigadas ? 'Desativar todas' : 'Ativar todas'}
        </button>
      </div>
      <p className="mt-1 text-sm text-suave">Escolha o que você quer receber no celular. Salva sozinho.</p>
      <ul className="mt-3 divide-y divide-linha">
        {AVISOS.map(([k, titulo, explicacao, rotulo, padrao]) => {
          const ligado = v(`notif_${k}`, 'on') !== 'off'
          return (
            <li key={k} className="py-3">
              <label className="flex min-h-[44px] items-start gap-3">
                <input type="checkbox" className="mt-1 h-6 w-6 shrink-0 accent-laranja" checked={ligado} onChange={(e) => void gravar(`notif_${k}`, e.target.checked ? 'on' : 'off')} />
                <span><span className="block font-extrabold">{titulo}</span><span className="block text-sm text-suave">{explicacao}</span></span>
              </label>
              {ligado && rotulo && (
                <label className="mt-1 flex items-center justify-between gap-3 pl-9 text-sm font-bold">{rotulo}
                  <select className="min-h-[44px] rounded-xl border border-linha bg-card px-3" value={v(`notif_${k}_dias`, String(padrao))} onChange={(e) => void gravar(`notif_${k}_dias`, e.target.value)}>
                    {[1, 2, 3, 5, 7, 10, 15].map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </label>
              )}
            </li>
          )
        })}
      </ul>
      <label className="mt-2 flex items-center justify-between gap-3 font-bold">Horário dos lembretes
        <select className="min-h-[44px] rounded-xl border border-linha bg-card px-3" value={v('notif_hora', '9')} onChange={(e) => void gravar('notif_hora', e.target.value)}>
          {[7, 8, 9, 10, 12, 14, 16, 18, 20].map((n) => <option key={n} value={n}>{n}h</option>)}
        </select>
      </label>
      <p role="status" className="mt-2 font-bold">{msg}</p>
    </section>
  )
}
