import { useState } from 'react'
import { brl } from '@/lib/format'
import { descreverSelecao, pedePessoas, precoUnitario, tetoEscolhas, validarSelecao } from '@/lib/opcoes'
import type { Item, Selection } from '@/types'

/** Produto tem alguma regra? Sem regra, a página segue com o botão simples. */
export const temRegras = (i: Item) => (i.price_mode ?? 'fixo') !== 'fixo' || !!i.choice_groups?.length || (i.min_qty ?? 1) > 1 || !!i.unit_label

export function EscolhaOpcoes({ item, onAdd }: { item: Item; onAdd: (sel: Selection, qty: number, preco: number, detalhes: string) => void }) {
  const [pessoas, setPessoas] = useState('')
  const [tamanho, setTamanho] = useState('')
  const [escolhas, setEscolhas] = useState<Record<string, string[]>>({})
  const [qty, setQty] = useState(item.min_qty ?? 1)
  const porPessoas = pedePessoas(item.price_mode)
  const sel: Selection = {
    ...(porPessoas && pessoas ? { people: Number(pessoas) } : {}),
    ...(item.price_mode === 'tamanho' && tamanho ? { size: tamanho } : {}),
    ...(item.choice_groups?.length ? { choices: escolhas } : {}),
  }
  const preco = precoUnitario(item, sel)
  const erro = validarSelecao(item, sel, qty)
  const marcar = (grupo: string, opcao: string, on: boolean) =>
    setEscolhas((e) => ({ ...e, [grupo]: on ? [...(e[grupo] ?? []), opcao] : (e[grupo] ?? []).filter((x) => x !== opcao) }))
  const ultima = Math.max(...(item.price_table ?? []).map((f) => f.people ?? 0))

  return (
    <div className="mt-5 space-y-5">
      {porPessoas && (
        <div>
          <label htmlFor="op-pessoas" className="block font-bold">Quantas pessoas?</label>
          <input id="op-pessoas" className="campo" type="number" inputMode="numeric" min={item.min_people ?? 1} max={ultima} value={pessoas} onChange={(e) => setPessoas(e.target.value)} />
          <p className="mt-1 text-sm text-tinta/70">De {item.min_people ?? 1} a {ultima} pessoas.</p>
        </div>
      )}
      {item.price_mode === 'tamanho' && (
        <div role="group" aria-label="Tamanho">
          <p className="font-bold">Tamanho</p>
          <div className="mt-1 flex flex-wrap gap-2">
            {item.price_table?.map((f) => (
              <button key={f.label} type="button" aria-pressed={tamanho === f.label} onClick={() => setTamanho(f.label)}
                className={`min-h-[44px] rounded-full border-2 px-4 font-bold ${tamanho === f.label ? 'border-laranja bg-laranja text-white' : 'border-tinta/20 bg-white'}`}>
                {f.label} · {brl(f.price)}
              </button>
            ))}
          </div>
        </div>
      )}
      {!porPessoas && (
        <div role="group" aria-label="Quantidade">
          <p className="font-bold">Quantidade{item.unit_label && ` (${item.unit_label})`}</p>
          <div className="mt-1 flex items-center gap-2">
            <button type="button" aria-label="Diminuir" disabled={qty <= (item.min_qty ?? 1)} className="h-11 w-11 rounded-full border-2 border-tinta/20 text-xl font-bold disabled:opacity-40" onClick={() => setQty(qty - 1)}>−</button>
            <span className="w-8 text-center font-bold" aria-live="polite">{qty}</span>
            <button type="button" aria-label="Aumentar" disabled={qty >= 50} className="h-11 w-11 rounded-full border-2 border-tinta/20 text-xl font-bold disabled:opacity-40" onClick={() => setQty(qty + 1)}>+</button>
          </div>
        </div>
      )}
      {item.choice_groups?.map((g) => {
        const marcadas = escolhas[g.name] ?? []
        const teto = tetoEscolhas(g, qty, sel.size)
        return (
          <fieldset key={g.name}>
            <legend className="font-bold">{g.name} <span className="font-normal text-tinta/70">({marcadas.length} de {teto})</span></legend>
            {g.per_unit && teto > 1 && <p className="text-sm text-tinta/70">A quantidade é dividida por igual entre os escolhidos.</p>}
            <div className="mt-1 grid grid-cols-2 gap-x-3">
              {g.options.map((o) => (
                <label key={o} className="flex min-h-[44px] items-center gap-2">
                  <input type="checkbox" className="h-6 w-6 shrink-0" checked={marcadas.includes(o)}
                    disabled={!marcadas.includes(o) && marcadas.length >= teto} onChange={(e) => marcar(g.name, o, e.target.checked)} />
                  <span>{o}{!!g.extras?.[o] && <span className="font-bold text-laranja"> + {brl(g.extras[o])}</span>}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )
      })}
      <div>
        {preco !== null && <p className="text-xl font-extrabold">Valor: <span className="text-laranja">{brl(preco * qty)}</span></p>}
        {erro && <p role="status" className="mt-1 text-sm font-bold">{erro}</p>}
        <button type="button" className="btn mt-3 w-full disabled:opacity-60 sm:w-auto" disabled={!!erro || preco === null}
          onClick={() => preco !== null && onAdd(sel, qty, preco, descreverSelecao(item, sel))}>
          Adicionar ao pedido
        </button>
      </div>
    </div>
  )
}
