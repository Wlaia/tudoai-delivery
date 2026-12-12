import { useState } from 'react'
import { brl, onlyDigits, waLink } from '@/lib/format'
import { listCustomers } from './adminApi'
import { Carregando, Falha, Titulo } from './ui'
import { useAsync } from './useAsync'

export function Clientes() {
  const r = useAsync(listCustomers)
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState<'todos' | 'cadastrados'>('todos')

  if (r.status === 'loading') return <><Titulo>Clientes</Titulo><Carregando /></>
  if (r.status === 'error') return <Falha onRetry={r.recarregar} />

  const q = busca.trim().toLowerCase()
  const lista = r.data.filter((c) => {
    if (filtro === 'cadastrados' && !c.cadastrado) return false
    if (!q) return true
    return c.name.toLowerCase().includes(q) || onlyDigits(c.whatsapp).includes(q)
  })

  return (
    <>
      <Titulo>Clientes</Titulo>
      <div className="mb-3 space-y-2">
        <input
          type="search"
          aria-label="Buscar cliente"
          className="campo mt-0"
          placeholder="Buscar por nome ou telefone…"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
        <div className="segmento" role="group" aria-label="Filtrar clientes">
          <button type="button" aria-pressed={filtro === 'todos'} onClick={() => setFiltro('todos')}>
            Todos ({r.data.length})
          </button>
          <button type="button" aria-pressed={filtro === 'cadastrados'} onClick={() => setFiltro('cadastrados')}>
            Com cadastro PIN ({r.data.filter((c) => c.cadastrado).length})
          </button>
        </div>
      </div>

      {lista.length === 0 ? (
        <p className="rounded-2xl border border-linha bg-card p-6 text-center text-suave">Nenhum cliente encontrado.</p>
      ) : (
        <ul className="space-y-2">
          {lista.map((c) => {
            const end = [c.default_address, c.default_numero && `nº ${c.default_numero}`, c.default_ref].filter(Boolean).join(' · ')
            return (
              <li key={c.id} className="rounded-2xl border border-linha bg-card p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-extrabold">{c.name}</p>
                    <p className="text-sm text-suave">{onlyDigits(c.whatsapp)}</p>
                  </div>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${c.cadastrado ? 'bg-verde/15 text-verde' : 'border border-linha text-suave'}`}>
                    {c.cadastrado ? 'Cadastrado' : 'Sem cadastro'}
                  </span>
                </div>
                {end && <p className="mt-1.5 text-xs text-suave">{end}</p>}
                <div className="mt-3 flex items-center justify-between border-t border-linha pt-2 text-sm">
                  <span>
                    <b>{c.n_pedidos}</b> {c.n_pedidos === 1 ? 'pedido' : 'pedidos'} · <b>{brl(c.total_gasto)}</b>
                  </span>
                  <a
                    href={waLink(c.whatsapp, `Olá, ${c.name.split(' ')[0]}!`)}
                    target="_blank"
                    rel="noreferrer"
                    className="font-bold text-whats underline"
                  >
                    WhatsApp
                  </a>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
