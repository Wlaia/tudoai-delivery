import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Trash2 } from 'lucide-react'
import { useStore } from '@/features/store/StoreContext'
import { Foto } from '@/components/Foto'
import { filtrarItens, type FiltroItens } from '@/lib/filtroItens'
import { brl } from '@/lib/format'
import { parsePreco, prepararRegras, validarRegras } from '@/lib/opcoes'
import { lerPromocao } from '@/lib/promocao'
import type { Item, PrintSector } from '@/types'
import { adminFriendly, deleteItem, listAllItems, listCategories, listPrintSectors, saveItem, uploadPhoto } from './adminApi'
import { RegrasItem } from './RegrasItem'
import { useConfig } from './useConfig'
import { Carregando, Falha, Titulo } from './ui'
import { useAsync } from './useAsync'

const VAZIO: Partial<Item> = { name: '', short_description: '', description: '', includes: [], price: 0, price_from: false, stock: 50, photos: [] }

function Formulario({ inicial, cats, setores, onFim }: { inicial: Partial<Item>; cats: { id: string; name: string }[]; setores: PrintSector[]; onFim: (salvou: boolean) => void }) {
  const [i, setI] = useState<Partial<Item> & { includesTxt?: string }>({ ...inicial, category_id: inicial.category_id ?? cats[0]?.id, includesTxt: (inicial.includes ?? []).join('\n') })
  const [msg, setMsg] = useState('')
  // texto, para aceitar "4.900,00" (campo numérico devolvia vazio e gravava R$ 0,00)
  const [precoTxt, setPrecoTxt] = useState(() => (inicial.price ? Number(inicial.price).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : ''))
  const [ocupado, setOcupado] = useState(false)
  const { settings } = useConfig()
  const [promoTxt, setPromoTxt] = useState(() => (inicial.promo_price != null ? Number(inicial.promo_price).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : ''))
  const [pctTxt, setPctTxt] = useState(() => (inicial.promo_percent ? String(inicial.promo_percent).replace('.', ',') : ''))
  const comDescontos = settings.descontos_ativo === 'on'
  const set = <K extends keyof Item>(k: K, v: Item[K]) => setI((s) => ({ ...s, [k]: v }))

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    if (!i.name?.trim()) return setMsg('Informe o nome.')
    const preco = (i.price_mode ?? 'fixo') === 'fixo' ? parsePreco(precoTxt) : 0
    if (preco === null) return setMsg('Preço inválido. Exemplo: 4.900,00')
    const regra = validarRegras(i)
    if (regra) return setMsg(regra)
    // com os descontos desligados a promoção guardada fica como está
    const promo = comDescontos ? lerPromocao(i.price_mode ?? 'fixo', preco, promoTxt, pctTxt, i.promo_until ?? '') : {}
    if (typeof promo === 'string') return setMsg(promo)
    setOcupado(true); setMsg('')
    try {
      const { includesTxt, ...resto } = i
      await saveItem({ ...prepararRegras({ ...resto, price: preco }), name: i.name.trim(), stock: Number(i.stock ?? 50),
        includes: (includesTxt ?? '').split('\n').map((x) => x.trim()).filter(Boolean), is_example: false, ...promo })
      onFim(true)
    } catch (err) { setMsg(adminFriendly(err)) } finally { setOcupado(false) }
  }
  const subir = async (files: FileList | null) => {
    if (!files?.length) return
    setOcupado(true); setMsg('')
    try {
      const novos: string[] = []
      for (const f of Array.from(files)) {
        if (!f.type.startsWith('image/')) { setMsg('Envie apenas imagens.'); continue }
        if (f.size > 5 * 1024 * 1024) { setMsg('Cada foto pode ter até 5 MB.'); continue }
        novos.push(await uploadPhoto(f))
      }
      set('photos', [...(i.photos ?? []), ...novos])
    } catch { setMsg('Não foi possível enviar a foto.') } finally { setOcupado(false) }
  }
  return (
    <form onSubmit={enviar} className="space-y-3">
      <div><label htmlFor="f-nome" className="block font-bold">Nome</label><input id="f-nome" className="campo" value={i.name ?? ''} onChange={(e) => set('name', e.target.value)} /></div>
      <div><label htmlFor="f-cat" className="block font-bold">Categoria</label>
        <select id="f-cat" className="campo" value={i.category_id} onChange={(e) => set('category_id', e.target.value)}>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
      {setores.length > 0 && (
        <div><label htmlFor="f-setor" className="block font-bold">Setor de preparo / impressão</label>
          <select id="f-setor" className="campo" value={i.sector_id ?? ''} onChange={(e) => set('sector_id', e.target.value || null)}>
            <option value="">Padrão / Caixa</option>
            {setores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select></div>
      )}
      <div><label htmlFor="f-curta" className="block font-bold">Descrição curta</label><input id="f-curta" className="campo" value={i.short_description ?? ''} onChange={(e) => set('short_description', e.target.value)} /></div>
      <div><label htmlFor="f-desc" className="block font-bold">Descrição</label><textarea id="f-desc" rows={3} className="campo" value={i.description ?? ''} onChange={(e) => set('description', e.target.value)} /></div>
      <div><label htmlFor="f-inc" className="block font-bold">Acompanhamentos / embalagem (opcional, um por linha)</label><textarea id="f-inc" rows={3} className="campo" value={i.includesTxt} onChange={(e) => setI((s) => ({ ...s, includesTxt: e.target.value }))} /></div>
      <div className="grid grid-cols-2 gap-3">
        {(i.price_mode ?? 'fixo') === 'fixo' && <div><label htmlFor="f-preco" className="block font-bold">Preço (R$)</label><input id="f-preco" inputMode="decimal" placeholder="0,00" className="campo" value={precoTxt} onChange={(e) => setPrecoTxt(e.target.value)} /></div>}
        <div><label htmlFor="f-estoque" className="block font-bold">Máximo em preparo ao mesmo tempo</label><input id="f-estoque" type="number" min="0" inputMode="numeric" className="campo" value={i.stock ?? 50} onChange={(e) => set('stock', e.target.value as unknown as number)} /></div>
      </div>
      <p className="text-xs text-suave">Estoque diário disponível para venda.</p>
      <RegrasItem valor={i} onChange={(patch) => setI((s) => ({ ...s, ...patch }))} />
      {comDescontos && (
        <fieldset className="grid grid-cols-2 gap-3 rounded-2xl border border-linha p-3">
          <legend className="px-1 font-bold">Promoção (opcional)</legend>
          {(i.price_mode ?? 'fixo') === 'fixo'
            ? <label className="block font-bold">Preço promocional<input inputMode="decimal" placeholder="0,00" className="campo" value={promoTxt} onChange={(e) => setPromoTxt(e.target.value)} /></label>
            : <label className="block font-bold">% de desconto<input inputMode="decimal" placeholder="10" className="campo" value={pctTxt} onChange={(e) => setPctTxt(e.target.value)} /></label>}
          <label className="block font-bold">Até<input type="date" className="campo" value={i.promo_until ?? ''} onChange={(e) => set('promo_until', e.target.value)} /></label>
        </fieldset>
      )}
      {(i.price_mode ?? 'fixo') === 'fixo' && <label className="flex min-h-[44px] items-center gap-3 font-bold"><input type="checkbox" className="h-6 w-6" checked={!!i.price_from} onChange={(e) => set('price_from', e.target.checked)} /> Mostrar "a partir de"</label>}
      <label className="flex min-h-[44px] items-center gap-3 font-bold"><input type="checkbox" className="h-6 w-6" checked={i.active !== false} onChange={(e) => set('active', e.target.checked)} /> Ativo no site</label>
      <label className="flex min-h-[44px] items-center gap-3 font-bold"><input type="checkbox" className="h-6 w-6" checked={!!i.featured} onChange={(e) => set('featured', e.target.checked)} /> Destacar na página inicial</label>
      <div><label htmlFor="f-ordem" className="block font-bold">Ordem de exibição</label><input id="f-ordem" type="number" inputMode="numeric" className="campo" value={i.sort_order ?? 0} onChange={(e) => set('sort_order', Number(e.target.value))} /></div>

      <div>
        <p className="font-bold">Fotos</p>
        <ul className="mt-2 flex flex-wrap gap-2">
          {(i.photos ?? []).map((p, n) => (
            <li key={p} className="relative">
              <Foto path={p} alt={`Foto ${n + 1}`} className="h-20 w-20 rounded-xl" />
              <button type="button" aria-label={`Remover foto ${n + 1}`} className="absolute -right-2 -top-2 h-8 w-8 rounded-full bg-tinta font-bold text-creme" onClick={() => set('photos', (i.photos ?? []).filter((x) => x !== p))}>×</button>
            </li>
          ))}
        </ul>
        <label htmlFor="f-foto" className="btn btn-claro mt-2 cursor-pointer">Enviar fotos</label>
        <input id="f-foto" type="file" accept="image/*" multiple className="sr-only" onChange={(e) => subir(e.target.files)} />
      </div>
      {msg && <p role="alert" className="font-bold" style={{ color: '#B3261E' }}>{msg}</p>}
      <button className="btn w-full disabled:opacity-60" disabled={ocupado}>{ocupado ? 'Aguarde…' : 'Salvar'}</button>
      <button type="button" className="btn btn-claro w-full" onClick={() => onFim(false)}>Cancelar</button>
    </form>
  )
}

type Vista = 'lista' | 'cards'
const CHAVE_VISTA = 'bmq-vista-catalogo'
const vistaSalva = (): Vista => { try { return localStorage.getItem(CHAVE_VISTA) === 'cards' ? 'cards' : 'lista' } catch { return 'lista' } }
const SEM_FILTRO: FiltroItens = { busca: '', categoria: '', situacao: 'todos' }

export function CatalogoAdmin() {
  const { href } = useStore()
  const r = useAsync(async () => ({ itens: await listAllItems(), cats: await listCategories(), setores: await listPrintSectors().catch(() => []) }))
  const [edit, setEdit] = useState<Partial<Item> | null>(null)
  const [filtro, setFiltro] = useState(SEM_FILTRO)
  const [vista, setVista] = useState<Vista>(vistaSalva)
  const trocar = (v: Vista) => { setVista(v); try { localStorage.setItem(CHAVE_VISTA, v) } catch { /* modo privado */ } }
  if (r.status === 'loading') return <><Titulo>Catálogo</Titulo><Carregando /></>
  if (r.status === 'error') return <Falha onRetry={r.recarregar} />
  const { itens, cats, setores } = r.data

  if (edit) return <><Titulo>{edit.id ? 'Editar item' : 'Novo item'}</Titulo>
    <Formulario inicial={edit} cats={cats} setores={setores} onFim={(ok) => { setEdit(null); if (ok) r.recarregar() }} /></>

  const alternar = async (i: Item) => { await saveItem({ id: i.id, active: !i.active }); r.recarregar() }
  const apagar = async (i: Item) => {
    if (!window.confirm(`Apagar "${i.name}"? Se já foi usado em pedidos, desative em vez de apagar.`)) return
    try { await deleteItem(i.id); r.recarregar() } catch { window.alert('Este item já está em pedidos. Desative-o em vez de apagar.') }
  }
  const lista = filtrarItens(itens, filtro)
  const filtrando = filtro.busca || filtro.categoria || filtro.situacao !== 'todos'
  const nomeCat = (id: string) => cats.find((c) => c.id === id)?.name ?? ''
  const controle = 'min-h-[40px] w-full min-w-0 rounded-xl border-2 border-linha bg-card px-3 text-sm font-bold'

  const acoes = (i: Item) => (
    <div className="flex shrink-0 items-center gap-1.5">
      <button aria-label={`${i.active ? 'Desativar' : 'Ativar'} ${i.name}`} aria-pressed={i.active} onClick={() => alternar(i)}
        className={`min-h-[36px] rounded-full px-3 text-xs font-bold ${i.active ? 'bg-[#2F7D4F] text-white' : 'border-2 border-linha bg-card'}`}>{i.active ? 'Ativo' : 'Inativo'}</button>
      <button aria-label={`Apagar ${i.name}`} onClick={() => apagar(i)} className="inline-flex h-9 w-9 items-center justify-center rounded-full border-2 border-linha bg-card"><Trash2 size={16} /></button>
    </div>
  )

  return (
    <>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h1 className="text-2xl font-extrabold">Catálogo</h1>
        <div className="flex gap-1.5">
          <Link to={href('/admin/categorias')} className="inline-flex min-h-[40px] items-center rounded-full border-2 border-linha bg-card px-3 text-sm font-bold">Categorias</Link>
          <button className="min-h-[40px] rounded-full bg-laranja px-4 text-sm font-bold text-white" onClick={() => setEdit(VAZIO)}>+ Novo</button>
        </div>
      </div>

      <div className="space-y-2">
        <input type="search" aria-label="Buscar item" placeholder="Buscar item…" className={controle} value={filtro.busca} onChange={(e) => setFiltro({ ...filtro, busca: e.target.value })} />
        <div className="grid grid-cols-2 gap-2">
          <select aria-label="Filtrar por categoria" className={controle} value={filtro.categoria} onChange={(e) => setFiltro({ ...filtro, categoria: e.target.value })}>
            <option value="">Categorias: todas</option>
            {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select aria-label="Filtrar por situação" className={controle} value={filtro.situacao} onChange={(e) => setFiltro({ ...filtro, situacao: e.target.value as FiltroItens['situacao'] })}>
            <option value="todos">Ativos e inativos</option>
            <option value="ativos">Só ativos</option>
            <option value="inativos">Só inativos</option>
          </select>
        </div>
      </div>

      <div className="my-2 flex items-center justify-between gap-2">
        <p role="status" className="text-sm">{lista.length} de {itens.length} itens
          {filtrando && <button className="ml-2 min-h-[36px] font-bold underline" onClick={() => setFiltro(SEM_FILTRO)}>Limpar</button>}</p>
        <div role="group" aria-label="Forma de ver os itens" className="flex gap-1 rounded-full bg-card p-1">
          {([['lista', '☰ Lista'], ['cards', '▦ Cards']] as const).map(([k, t]) => (
            <button key={k} aria-pressed={vista === k} onClick={() => trocar(k)} className={`min-h-[32px] rounded-full px-3 text-sm font-bold ${vista === k ? 'bg-tinta text-creme' : ''}`}>{t}</button>
          ))}
        </div>
      </div>

      {lista.length === 0 ? <p className="rounded-2xl bg-card p-6 text-center">{itens.length ? 'Nenhum item com esses filtros.' : 'Nenhum item ainda.'}</p>
        : vista === 'lista' ? (
          <ul className="space-y-1.5">
            {lista.map((i) => (
              <li key={i.id} className="flex items-center gap-2 rounded-2xl bg-card p-2">
                <button onClick={() => setEdit(i)} aria-label={`Editar ${i.name}`} className={`flex min-w-0 flex-1 items-center gap-2 text-left ${i.active ? '' : 'opacity-60'}`}>
                  <Foto path={i.photos[0]} alt="" className="h-12 w-12 shrink-0 rounded-lg" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-extrabold">{i.featured && <span role="img" aria-label="Em destaque">⭐ </span>}{i.name}</span>
                    <span className="block truncate text-xs">{brl(i.price)} · estoque {i.stock}</span>
                    <span className="block truncate text-xs text-suave">{nomeCat(i.category_id)}</span>
                  </span>
                </button>
                {acoes(i)}
              </li>
            ))}
          </ul>
        ) : (
          <ul className="grid grid-cols-2 gap-2 lg:grid-cols-3">
            {lista.map((i) => (
              <li key={i.id} className="flex min-w-0 flex-col rounded-2xl bg-card p-2">
                <button onClick={() => setEdit(i)} aria-label={`Editar ${i.name}`} className={`flex flex-1 flex-col justify-start text-left ${i.active ? '' : 'opacity-60'}`}>
                  <Foto path={i.photos[0]} alt="" className="aspect-square w-full rounded-xl" />
                  <span className="mt-1.5 line-clamp-2 text-sm font-extrabold leading-tight">{i.featured && <span role="img" aria-label="Em destaque">⭐ </span>}{i.name}</span>
                  <span className="block text-sm font-bold text-laranja">{brl(i.price)}</span>
                  <span className="block truncate text-xs text-suave">estoque {i.stock} · {nomeCat(i.category_id)}</span>
                </button>
                <div className="mt-2 flex justify-between">{acoes(i)}</div>
              </li>
            ))}
          </ul>
        )}
      <p className="mt-3 text-center text-xs text-suave">Toque no item para editar.</p>
    </>
  )
}
