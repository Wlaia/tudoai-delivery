import { useState } from 'react'
import { saveSetting } from './adminApi'

// chave, título, explicação, texto do campo de dias, padrão
const AVISOS: [string, string, string, string?, number?][] = [
  ['nova', 'Nova pré-reserva', 'Na hora em que o cliente envia o pedido.'],
  ['sem_resposta', 'Pedido sem resposta', 'Quando você ainda não aceitou nem recusou.', 'Dias depois do pedido', 1],
  ['sinal', 'Cobrar o sinal', 'Quando o pedido foi aceito e o sinal não entrou.', 'Dias depois de aceitar', 2],
  ['saldo', 'Cobrar o saldo', 'Antes da festa, se o saldo não foi marcado como recebido.', 'Dias antes da festa', 1],
  ['vespera', 'Festa amanhã', 'Na véspera, com horário e endereço.'],
  ['pos', 'Agradecer a festa', 'Para agradecer e pedir um depoimento.', 'Dias depois da festa', 1],
]

export function Notificacoes({ valores }: { valores: Record<string, string> }) {
  const [mudou, setMudou] = useState<Record<string, string>>({})
  const [msg, setMsg] = useState('')
  const v = (k: string, padrao: string) => mudou[k] ?? valores[k] ?? padrao

  const gravar = async (k: string, valor: string) => {
    setMudou((m) => ({ ...m, [k]: valor })); setMsg('')
    try { await saveSetting(k, valor); setMsg('Salvo!') } catch { setMsg('Não foi possível salvar.') }
  }

  return (
    <section aria-labelledby="titulo-notificacoes" className="mt-4 rounded-festa bg-white p-4">
      <h2 id="titulo-notificacoes" className="text-xl font-extrabold">Notificações</h2>
      <p className="text-sm">Escolha o que você quer receber no celular. Salva sozinho.</p>
      <ul className="mt-3 divide-y divide-tinta/10">
        {AVISOS.map(([k, titulo, explicacao, rotulo, padrao]) => {
          const ligado = v(`notif_${k}`, 'on') !== 'off'
          return (
            <li key={k} className="py-3">
              <label className="flex min-h-[44px] items-start gap-3">
                <input type="checkbox" className="mt-1 h-6 w-6 shrink-0" checked={ligado} onChange={(e) => void gravar(`notif_${k}`, e.target.checked ? 'on' : 'off')} />
                <span><span className="block font-extrabold">{titulo}</span><span className="block text-sm text-tinta/70">{explicacao}</span></span>
              </label>
              {ligado && rotulo && (
                <label className="mt-1 flex items-center justify-between gap-3 pl-9 text-sm font-bold">{rotulo}
                  <select className="min-h-[44px] rounded-xl border-2 border-tinta/20 bg-white px-3" value={v(`notif_${k}_dias`, String(padrao))} onChange={(e) => void gravar(`notif_${k}_dias`, e.target.value)}>
                    {[1, 2, 3, 5, 7, 10, 15].map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </label>
              )}
            </li>
          )
        })}
      </ul>
      <label className="mt-2 flex items-center justify-between gap-3 font-bold">Horário dos lembretes
        <select className="min-h-[44px] rounded-xl border-2 border-tinta/20 bg-white px-3" value={v('notif_hora', '9')} onChange={(e) => void gravar('notif_hora', e.target.value)}>
          {[7, 8, 9, 10, 12, 14, 16, 18, 20].map((n) => <option key={n} value={n}>{n}h</option>)}
        </select>
      </label>
      <p role="status" className="mt-2 font-bold">{msg}</p>
    </section>
  )
}
