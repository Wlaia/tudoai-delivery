import { useState } from 'react'
import { parseOpcoes, parsePreco, textoOpcoes } from '@/lib/opcoes'
import type { ChoiceGroup, Item, PriceMode } from '@/types'

interface Linha { label: string; people: string; price: string }
interface Grupo extends Omit<ChoiceGroup, 'options' | 'extras'> { texto: string }

const preco = (v: number) => (Number.isFinite(v) ? v.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '')
const botao = 'min-h-[40px] rounded-full border-2 border-tinta/20 bg-white px-3 text-sm font-bold'

/** Campos das regras do produto. Guarda o texto digitado e devolve os valores prontos. */
export function RegrasItem({ valor, onChange }: { valor: Partial<Item>; onChange: (patch: Partial<Item>) => void }) {
  const modo = valor.price_mode ?? 'fixo'
  const [linhas, setLinhas] = useState<Linha[]>(() => (valor.price_table ?? []).map((f) => ({ label: f.label, people: f.people ? String(f.people) : '', price: preco(f.price) })))
  const [grupos, setGrupos] = useState<Grupo[]>(() => (valor.choice_groups ?? []).map(({ options, extras, ...g }) => ({ ...g, texto: textoOpcoes({ ...g, options, extras }) })))

  const mudarLinhas = (novas: Linha[]) => {
    setLinhas(novas)
    onChange({ price_table: novas.map((l) => ({ label: l.label.trim(), people: l.people ? Number(l.people) : null, price: parsePreco(l.price) ?? NaN })) })
  }
  const mudarGrupos = (novos: Grupo[]) => {
    setGrupos(novos)
    onChange({ choice_groups: novos.map(({ texto, ...g }) => ({ ...g, name: g.name.trim(), ...parseOpcoes(texto) })) })
  }
  const linha = (n: number, p: Partial<Linha>) => mudarLinhas(linhas.map((l, i) => (i === n ? { ...l, ...p } : l)))
  const grupo = (n: number, p: Partial<Grupo>) => mudarGrupos(grupos.map((g, i) => (i === n ? { ...g, ...p } : g)))

  return (
    <fieldset className="space-y-3 rounded-2xl border-2 border-tinta/10 p-3">
      <legend className="px-1 font-extrabold">Opções do produto</legend>
      <div><label htmlFor="r-modo" className="block font-bold">Como é o preço</label>
        <select id="r-modo" className="campo" value={modo} onChange={(e) => onChange({ price_mode: e.target.value as PriceMode })}>
          <option value="fixo">Preço único</option>
          <option value="por_pessoa">Valor por pessoa (multiplica)</option>
          <option value="pessoas">Faixas de pessoas (valor fechado)</option>
          <option value="tamanho">Por tamanho</option>
        </select></div>

      {(modo === 'pessoas' || modo === 'por_pessoa') && (
        <div><label htmlFor="r-min-pessoas" className="block font-bold">Mínimo de pessoas</label>
          <input id="r-min-pessoas" type="number" min="1" inputMode="numeric" className="campo" value={valor.min_people ?? ''} onChange={(e) => onChange({ min_people: e.target.value ? Number(e.target.value) : null })} /></div>
      )}
      {modo === 'por_pessoa' && (
        <div className="grid grid-cols-2 gap-3">
          <label className="block font-bold">Preço por pessoa (R$)
            <input inputMode="decimal" placeholder="0,00" className="campo" value={linhas[0]?.price ?? ''} onChange={(e) => mudarLinhas([{ label: '', people: linhas[0]?.people ?? '', price: e.target.value }])} /></label>
          <label className="block font-bold">Máximo de pessoas
            <input type="number" min="1" inputMode="numeric" className="campo" value={linhas[0]?.people ?? ''} onChange={(e) => mudarLinhas([{ label: '', price: linhas[0]?.price ?? '', people: e.target.value }])} /></label>
        </div>
      )}
      {(modo === 'pessoas' || modo === 'tamanho') && (
        <div className="space-y-2">
          <p className="font-bold">Tabela de preços</p>
          {linhas.map((l, n) => (
            <div key={n} className="flex items-center gap-2">
              {modo === 'pessoas'
                ? <input aria-label={`Até quantas pessoas, linha ${n + 1}`} placeholder="Até (pessoas)" type="number" min="1" inputMode="numeric" className="campo min-w-0" value={l.people} onChange={(e) => linha(n, { people: e.target.value })} />
                : <input aria-label={`Nome do tamanho, linha ${n + 1}`} placeholder="Tamanho (ex.: 2 kg)" className="campo min-w-0" value={l.label} onChange={(e) => linha(n, { label: e.target.value })} />}
              <input aria-label={`Preço, linha ${n + 1}`} placeholder="R$" inputMode="decimal" className="campo min-w-0" value={l.price} onChange={(e) => linha(n, { price: e.target.value })} />
              <button type="button" aria-label={`Remover linha ${n + 1}`} className="h-10 w-10 shrink-0 rounded-full border-2 border-tinta/20 bg-white font-bold" onClick={() => mudarLinhas(linhas.filter((_, i) => i !== n))}>×</button>
            </div>
          ))}
          <button type="button" className={botao} onClick={() => mudarLinhas([...linhas, { label: '', people: '', price: '' }])}>+ Linha</button>
        </div>
      )}

      <div className={modo === 'por_pessoa' ? 'hidden' : 'grid grid-cols-2 gap-3'}>
        <div><label htmlFor="r-unidade" className="block font-bold">Vendido por</label>
          <input id="r-unidade" placeholder="ex.: cento" className="campo" value={valor.unit_label ?? ''} onChange={(e) => onChange({ unit_label: e.target.value })} /></div>
        {modo !== 'pessoas' && <div><label htmlFor="r-min" className="block font-bold">Mínimo</label>
          <input id="r-min" type="number" min="1" max="50" inputMode="numeric" className="campo" value={valor.min_qty ?? 1} onChange={(e) => onChange({ min_qty: Number(e.target.value) })} /></div>}
      </div>

      <div className="space-y-3">
        <p className="font-bold">Escolhas do cliente (sabores, massa, recheio…)</p>
        <p className="text-sm text-tinta/70">Para uma opção cobrada à parte, escreva o valor: Topo de bolo = 35,00</p>
        {grupos.map((g, n) => (
          <div key={n} className="space-y-2 rounded-xl bg-white p-3">
            <input aria-label={`Nome do grupo ${n + 1}`} placeholder="Nome (ex.: Sabores)" className="campo" value={g.name} onChange={(e) => grupo(n, { name: e.target.value })} />
            <textarea aria-label={`Opções do grupo ${n + 1}, uma por linha`} placeholder={'Uma opção por linha. Para cobrar a mais: Topo de bolo = 35,00'} rows={4} className="campo" value={g.texto} onChange={(e) => grupo(n, { texto: e.target.value })} />
            <div className="grid grid-cols-2 gap-2">
              <label className="block text-sm font-bold">Escolher no mínimo<input type="number" min="0" inputMode="numeric" className="campo" value={g.min} onChange={(e) => grupo(n, { min: Number(e.target.value) })} /></label>
              <label className="block text-sm font-bold">No máximo<input type="number" min="1" inputMode="numeric" className="campo" value={g.max} onChange={(e) => grupo(n, { max: Number(e.target.value) })} /></label>
            </div>
            <label className="flex min-h-[44px] items-center gap-3 text-sm font-bold"><input type="checkbox" className="h-6 w-6" checked={g.per_unit} onChange={(e) => grupo(n, { per_unit: e.target.checked })} /> O máximo vale para cada unidade (2 centos = o dobro)</label>
            <button type="button" className="font-bold underline" onClick={() => mudarGrupos(grupos.filter((_, i) => i !== n))}>Remover grupo</button>
          </div>
        ))}
        <button type="button" className={botao} onClick={() => mudarGrupos([...grupos, { name: '', min: 1, max: 1, per_unit: false, texto: '' }])}>+ Grupo de escolha</button>
      </div>
    </fieldset>
  )
}
