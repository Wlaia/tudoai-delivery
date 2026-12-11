import { useState } from 'react'
import { brl } from '@/lib/format'
import { descreverSelecao, pedePessoas, precoUnitario, rotuloOpcao, tetoEscolhas, validarSelecao } from '@/lib/opcoes'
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
          <p className="mt-1 text-sm text-suave">De {item.min_people ?? 1} a {ultima} pessoas.</p>
        </div>
      )}
      {item.price_mode === 'tamanho' && (
        <div role="group" aria-label="Tamanho">
          <p className="font-bold">Tamanho</p>
          <div className="mt-1 flex flex-wrap gap-2">
            {item.price_table?.map((f) => (
              <button key={f.label} type="button" aria-pressed={tamanho === f.label} onClick={() => setTamanho(f.label)}
                className={`min-h-[44px] rounded-full border px-4 font-bold transition ${tamanho === f.label ? 'border-laranja bg-laranja text-white' : 'border-linha bg-card text-tinta hover:border-laranja/60'}`}>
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
            <button type="button" aria-label="Diminuir" disabled={qty <= (item.min_qty ?? 1)} className="h-11 w-11 rounded-full border border-linha bg-card text-xl font-bold text-tinta disabled:opacity-40" onClick={() => setQty(qty - 1)}>−</button>
            <span className="w-8 text-center font-bold" aria-live="polite">{qty}</span>
            <button type="button" aria-label="Aumentar" disabled={qty >= 50} className="h-11 w-11 rounded-full border border-linha bg-card text-xl font-bold text-tinta disabled:opacity-40" onClick={() => setQty(qty + 1)}>+</button>
          </div>
        </div>
      )}
      {item.choice_groups?.map((g) => {
        const marcadas = escolhas[g.name] ?? []
        const teto = tetoEscolhas(g, qty, sel.size)
        const opcao = (o: string) => {
          const marcada = marcadas.includes(o)
          // Escolha unica obrigatoria (min=1 e max=1, ex.: "Ponto da carne"): radio.
          // Com caixa de selecao, ao marcar uma opcao as demais ficavam desabilitadas
          // pelo teto, e o toque na outra opcao nao selecionava nada.
          if (g.min === 1 && g.max === 1) {
            return (
              <label key={o} className={`flex min-h-[52px] cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 leading-snug transition ${marcada ? 'border-laranja bg-laranja/15 font-bold text-tinta' : 'border-linha bg-card text-tinta hover:border-laranja/60'}`}>
                <input type="radio" name={`opcao-${g.name}`} className="h-6 w-6 shrink-0 accent-laranja" checked={marcada} onChange={() => setEscolhas((e) => ({ ...e, [g.name]: [o] }))} />
                <span className="flex-1">{rotuloOpcao(o).nome}</span>
                {!!g.extras?.[o] && <span className="shrink-0 font-bold text-laranja">+ {brl(g.extras[o])}</span>}
              </label>
            )
          }
          const travada = !marcada && marcadas.length >= teto
          return (
            <label key={o} className={`flex min-h-[52px] items-center gap-3 rounded-xl border px-3 py-2 leading-snug transition ${marcada ? 'border-laranja bg-laranja/15 font-bold text-tinta' : 'border-linha bg-card text-tinta hover:border-laranja/60'} ${travada ? 'opacity-50' : 'cursor-pointer'}`}>
              <input type="checkbox" className="h-6 w-6 shrink-0 accent-laranja" checked={marcada} disabled={travada} onChange={(e) => marcar(g.name, o, e.target.checked)} />
              <span className="flex-1">{rotuloOpcao(o).nome}</span>
              {!!g.extras?.[o] && <span className="shrink-0 font-bold text-laranja">+ {brl(g.extras[o])}</span>}
            </label>
          )
        }
        const comuns = g.options.filter((o) => !rotuloOpcao(o).consultar)
        const aConsultar = g.options.filter((o) => rotuloOpcao(o).consultar)
        const lista = 'mt-2 grid gap-2 sm:grid-cols-2'
        return (
          <fieldset key={g.name} className="border-t border-linha pt-4">
            <legend className="block w-full text-lg font-extrabold">{g.name} <span className="text-base font-normal text-suave">({marcadas.length} de {teto})</span></legend>
            {g.per_unit && teto > 1 && <p className="clear-left text-sm text-suave">A quantidade é dividida por igual entre os escolhidos.</p>}
            {comuns.length > 0 && <div className={`clear-left ${lista}`}>{comuns.map(opcao)}</div>}
            {aConsultar.length > 0 && (
              <>
                <p className="clear-left mt-4 font-bold text-laranja">{aConsultar.some((o) => rotuloOpcao(o).especial) ? 'Especiais · valor a consultar' : 'Valor a consultar'}</p>
                <div className={lista}>{aConsultar.map(opcao)}</div>
              </>
            )}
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
