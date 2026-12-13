import { useState, type FormEvent } from 'react'
import { Printer, Trash2 } from 'lucide-react'
import type { PrintMode, PrintSector } from '@/types'
import { adminFriendly, deletePrintSector, listPrintSectors, savePrintSector, saveSetting } from './adminApi'
import { Carregando, Falha, Titulo } from './ui'
import { useAsync } from './useAsync'
import { useConfig } from './useConfig'

const MODOS: [PrintMode, string, string][] = [
  ['unico', 'Cupom único (padrão)', 'Imprime 1 cupom completo com todos os itens do pedido.'],
  ['caixa_e_setores', 'Caixa + Comandas por setor', 'Imprime a via do caixa/entrega e, com corte/separador, 1 comanda por área com itens no pedido.'],
  ['somente_setores', 'Somente comandas por setor', 'Imprime apenas as comandas separadas de cada área de preparo.'],
]

export function Setores() {
  const r = useAsync(listPrintSectors)
  const { settings } = useConfig()
  const [modoLocal, setModoLocal] = useState<PrintMode | null>(null)
  const [editId, setEditId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [sortOrder, setSortOrder] = useState('0')
  const [printPrices, setPrintPrices] = useState(false)
  const [msg, setMsg] = useState('')
  const [ocupado, setOcupado] = useState(false)

  if (r.status === 'loading') return <><Titulo>Setores de impressão</Titulo><Carregando /></>
  if (r.status === 'error') return <Falha onRetry={r.recarregar} />

  const modoAtual = modoLocal ?? (settings.print_mode as PrintMode) ?? 'unico'

  const limpar = () => {
    setEditId(null)
    setName('')
    setSortOrder('0')
    setPrintPrices(false)
    setMsg('')
  }

  const trocarModo = async (modo: PrintMode) => {
    setMsg('')
    setModoLocal(modo)
    try {
      await saveSetting('print_mode', modo)
      setMsg('Modo de impressão atualizado.')
    } catch (err) {
      setMsg(adminFriendly(err))
    }
  }

  const salvar = async (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return setMsg('Informe o nome do setor (ex.: Cozinha, Bar).')
    setOcupado(true)
    setMsg('')
    try {
      await savePrintSector({
        id: editId ?? undefined,
        name: name.trim(),
        sort_order: Number(sortOrder) || 0,
        print_prices: printPrices,
        active: true,
      })
      limpar()
      r.recarregar()
    } catch (err) {
      setMsg(adminFriendly(err))
    } finally {
      setOcupado(false)
    }
  }

  const editar = (s: PrintSector) => {
    setEditId(s.id)
    setName(s.name)
    setSortOrder(String(s.sort_order ?? 0))
    setPrintPrices(!!s.print_prices)
    setMsg('')
  }

  const apagar = async (s: PrintSector) => {
    if (!confirm(`Apagar o setor "${s.name}"? Os produtos vinculados voltarão para o padrão (Caixa).`)) return
    await deletePrintSector(s.id)
    if (editId === s.id) limpar()
    r.recarregar()
  }

  return (
    <div className="space-y-6">
      <Titulo>Setores de impressão</Titulo>

      <section className="space-y-3 rounded-2xl border border-linha bg-card p-4">
        <h2 className="flex items-center gap-2 text-base font-extrabold">
          <Printer size={18} className="text-laranja" /> Modo de impressão da loja
        </h2>
        <div className="space-y-2">
          {MODOS.map(([k, titulo, desc]) => (
            <button
              key={k}
              type="button"
              onClick={() => void trocarModo(k)}
              className={`w-full rounded-xl border p-3 text-left transition ${
                modoAtual === k ? 'border-laranja bg-laranja/10' : 'border-linha bg-creme'
              }`}
            >
              <p className="text-sm font-extrabold">{titulo}</p>
              <p className="mt-0.5 text-xs text-suave">{desc}</p>
            </button>
          ))}
        </div>
      </section>

      <form onSubmit={salvar} className="space-y-3 rounded-2xl border border-linha bg-card p-4">
        <h2 className="text-base font-extrabold">{editId ? 'Editar setor' : 'Novo setor de preparo'}</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label htmlFor="s-nome" className="block text-sm font-bold">Nome do setor *</label>
            <input
              id="s-nome"
              className="campo"
              placeholder="Ex.: Cozinha, Bar, Estação de Açaí"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="s-ord" className="block text-sm font-bold">Ordem</label>
            <input
              id="s-ord"
              type="number"
              inputMode="numeric"
              className="campo"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
            />
          </div>
        </div>
        <label className="flex min-h-[40px] items-center gap-2 text-sm font-bold">
          <input
            type="checkbox"
            className="h-5 w-5 accent-laranja"
            checked={printPrices}
            onChange={(e) => setPrintPrices(e.target.checked)}
          />
          Mostrar preços na comanda deste setor
        </label>
        {msg && <p role="status" className="text-sm font-bold text-laranja">{msg}</p>}
        <div className="flex gap-2">
          <button className="btn flex-1" disabled={ocupado}>{ocupado ? 'Salvando…' : editId ? 'Salvar alterações' : 'Adicionar setor'}</button>
          {editId && <button type="button" className="btn-contorno" onClick={limpar}>Cancelar</button>}
        </div>
      </form>

      <section className="space-y-2">
        <h2 className="text-base font-extrabold">Setores cadastrados ({r.data.length})</h2>
        {r.data.length === 0 ? (
          <p className="rounded-2xl border border-linha bg-card p-5 text-center text-sm text-suave">
            Nenhum setor cadastrado ainda. Crie setores como <b>Cozinha</b>, <b>Bar</b> ou <b>Estação de Açaí</b> e depois vincule nos produtos do cardápio.
          </p>
        ) : (
          <ul className="space-y-2">
            {r.data.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 rounded-2xl border border-linha bg-card p-3.5">
                <button type="button" onClick={() => editar(s)} className="min-w-0 flex-1 text-left">
                  <p className="truncate font-extrabold">{s.name}</p>
                  <p className="text-xs text-suave">
                    Ordem {s.sort_order} · {s.print_prices ? 'Com preços' : 'Sem preços'}
                  </p>
                </button>
                <button
                  type="button"
                  aria-label={`Apagar ${s.name}`}
                  onClick={() => void apagar(s)}
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-linha"
                >
                  <Trash2 size={16} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
