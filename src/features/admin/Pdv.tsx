import { useEffect, useMemo, useRef, useState, type ComponentType, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Banknote, Bike, CheckCircle2, CreditCard, Minus, Plus, Printer, Search, ShoppingBag, Store, Trash2, UserCheck, WalletCards, X } from 'lucide-react'
import { Foto } from '@/components/Foto'
import { IconePix } from '@/components/IconePix'
import { EscolhaOpcoes, temRegras } from '@/features/catalog/EscolhaOpcoes'
import { useStore } from '@/features/store/StoreContext'
import { brl, onlyDigits, todayISO } from '@/lib/format'
import { chaveLinha, parsePreco, pedePessoas, validarSelecao } from '@/lib/opcoes'
import { aplicarPromocao } from '@/lib/promocao'
import { agruparItensPorSetor, imprimirCupom58mm, rawbtHref } from '@/lib/printer'
import type { BookingStatus, PaymentMethod, Item, PrintMode, Selection } from '@/types'
import {
  adminFriendly,
  createPdvOrder,
  listAllItems,
  listAllPackages,
  listCategoriasAdmin,
  listCustomers,
  listZones,
  type AdminBooking,
  type ClienteAdmin,
} from './adminApi'
import { Carregando, Falha, Titulo } from './ui'
import { useAsync } from './useAsync'
import { useConfig } from './useConfig'

interface PdvCartLine {
  key: string
  item_id: string | null
  package_id: string | null
  name: string
  unit_price: number
  qty: number
  details?: string
}

const PAGAMENTOS: [PaymentMethod, string, ComponentType<{ size?: number }>][] = [
  ['pix_maquininha', 'Pix', IconePix],
  ['credito', 'Crédito', CreditCard],
  ['debito', 'Débito', WalletCards],
  ['dinheiro', 'Dinheiro', Banknote],
]

const STATUS_OPCOES: [BookingStatus, string][] = [
  ['realizado', 'Entregue (concluído)'],
  ['aguardando_sinal', 'Em produção'],
  ['confirmado', 'Saiu p/ entrega'],
  ['pendente', 'Recebido (pendente)'],
]

const carregarDadosPdv = async () => {
  const [cats, items, packages, zones, customers] = await Promise.all([
    listCategoriasAdmin(),
    listAllItems(),
    listAllPackages(),
    listZones(),
    listCustomers(),
  ])
  return {
    cats: cats.filter((c) => c.active),
    items: items.filter((i) => i.active),
    packages: packages.filter((p) => p.active !== false),
    zones: zones.filter((z) => z.active),
    customers,
  }
}

/** Linha da venda; guarda as escolhas para conferir de novo ao mudar a quantidade. */
type Linha = PdvCartLine & { sel?: Selection }

function JanelaOpcoes({ item, onAdd, onClose }: { item: Item; onAdd: (sel: Selection, qty: number, preco: number, detalhes: string) => void; onClose: () => void }) {
  const caixa = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (!caixa.current?.open) caixa.current?.showModal()
  }, [])
  return (
    <dialog
      ref={caixa}
      onCancel={onClose}
      aria-labelledby="titulo-opcoes"
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-2xl border border-linha bg-creme p-0 text-tinta shadow-xl backdrop:bg-black/60 sm:m-auto sm:max-w-lg sm:rounded-2xl"
    >
      <div className="sticky top-0 flex items-start justify-between gap-3 border-b border-linha bg-creme px-4 py-2">
        <h2 id="titulo-opcoes" className="min-w-0 py-2 text-lg font-extrabold leading-snug">{item.name}</h2>
        <button type="button" aria-label="Fechar" onClick={onClose} className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-suave">
          <X size={22} />
        </button>
      </div>
      <div className="px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] [&>div]:mt-4">
        <EscolhaOpcoes item={item} onAdd={onAdd} />
      </div>
    </dialog>
  )
}

export function Pdv() {
  const { href } = useStore()
  const { settings } = useConfig()
  const r = useAsync(carregarDadosPdv)

  const [mode, setMode] = useState<'balcao' | 'delivery'>('balcao')
  // no celular a venda é em dois passos; no computador as duas colunas aparecem juntas
  const [etapa, setEtapa] = useState<'itens' | 'fechar'>('itens')
  const [whatsapp, setWhatsapp] = useState('')
  const [name, setName] = useState('')
  const [selectedCustomer, setSelectedCustomer] = useState<ClienteAdmin | null>(null)
  const [rua, setRua] = useState('')
  const [numero, setNumero] = useState('')
  const [ref, setRef] = useState('')
  const [zoneId, setZoneId] = useState('')

  const [catFiltro, setCatFiltro] = useState<string>('todos')
  const [buscaItem, setBuscaItem] = useState('')
  const [cart, setCart] = useState<Linha[]>([])
  const [escolhendo, setEscolhendo] = useState<Item | null>(null)
  const [descontoTxt, setDescontoTxt] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('pix_maquininha')
  const [trocoTxt, setTrocoTxt] = useState('')
  const [paid, setPaid] = useState(true)
  const [status, setStatus] = useState<BookingStatus>('realizado')
  const [notes, setNotes] = useState('')

  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [pedidoCriado, setPedidoCriado] = useState<AdminBooking | null>(null)

  const waDigits = onlyDigits(whatsapp)

  const sugestoesClientes = useMemo(() => {
    if (r.status !== 'ok') return []
    const q = whatsapp.trim().toLowerCase()
    if (!q || selectedCustomer) return []
    const d = onlyDigits(q)
    return r.data.customers
      .filter((c) => (d.length >= 3 ? onlyDigits(c.whatsapp).includes(d) : c.name.toLowerCase().includes(q)))
      .slice(0, 5)
  }, [r, whatsapp, selectedCustomer])

  if (r.status === 'loading') return <><Titulo>PDV · Lançar venda</Titulo><Carregando /></>
  if (r.status === 'error') return <Falha onRetry={r.recarregar} />

  const { cats, items, packages, zones, customers } = r.data
  // preço de hoje, com a mesma regra de promoção do site
  const vitrine = items.map((i) => aplicarPromocao({
    ...i,
    price: Number(i.price),
    promo_price: i.promo_price == null ? null : Number(i.promo_price),
    promo_percent: i.promo_percent == null ? null : Number(i.promo_percent),
  }, settings.descontos_ativo === 'on', todayISO()))

  const aplicarCliente = (c: ClienteAdmin) => {
    setSelectedCustomer(c)
    setWhatsapp(onlyDigits(c.whatsapp))
    setName(c.name)
    if (c.default_address) setRua(c.default_address)
    if (c.default_numero) setNumero(c.default_numero)
    if (c.default_ref) setRef(c.default_ref)
  }

  const buscarPorWhatsapp = (valor?: string) => {
    const d = onlyDigits(valor ?? whatsapp)
    if (d.length < 8) {
      setSelectedCustomer(null)
      return
    }
    const achado = customers.find((c) => {
      const cw = onlyDigits(c.whatsapp)
      return cw === d || cw.endsWith(d) || d.endsWith(cw)
    })
    if (achado) aplicarCliente(achado)
  }

  const trocarModo = (novo: 'balcao' | 'delivery') => {
    setMode(novo)
    setErro('')
    if (novo === 'balcao') {
      setStatus('realizado')
      setPaid(true)
    } else {
      setStatus('aguardando_sinal')
      setPaid(false)
      if (!zoneId && zones[0]) setZoneId(zones[0].id)
    }
  }

  const addLine = (line: Omit<Linha, 'qty'>, qty = 1) => {
    setCart((prev) => {
      const idx = prev.findIndex((l) => l.key === line.key)
      if (idx >= 0) return prev.map((l, i) => (i === idx ? { ...l, qty: l.qty + qty } : l))
      return [...prev, { ...line, qty }]
    })
  }

  // item com opções respeita o mínimo do cadastro: abaixo dele a linha sai da venda
  const setQty = (key: string, delta: number) => {
    setCart((prev) => prev.flatMap((l) => {
      if (l.key !== key) return [l]
      const qty = l.qty + delta
      const item = l.sel && vitrine.find((i) => i.id === l.item_id)
      if (qty <= 0 || (item && qty < (item.min_qty ?? 1))) return []
      if (item && validarSelecao(item, l.sel!, qty)) return [l]
      return [{ ...l, qty }]
    }))
  }

  const qtyOf = (key: string) => cart.find((l) => l.key === key)?.qty ?? 0

  const adicionarComOpcoes = (item: Item, sel: Selection, qty: number, preco: number, details: string) => {
    // item por pessoas vai sempre com quantidade 1: cada escolha é uma linha
    const key = chaveLinha('item', item.id, sel) + (pedePessoas(item.price_mode) ? `#${cart.length}-${Date.now()}` : '')
    addLine({ key, item_id: item.id, package_id: null, name: item.name, unit_price: preco, details, sel }, qty)
    setEscolhendo(null)
  }

  const selectedZone = zones.find((z) => z.id === zoneId) ?? null
  const deliveryFee = mode === 'delivery' ? (selectedZone?.fee ?? 0) : 0
  const itemsTotal = cart.reduce((s, l) => s + l.unit_price * l.qty, 0)
  const discount = Math.max(0, parsePreco(descontoTxt) ?? 0)
  const total = Math.max(0, itemsTotal + deliveryFee - discount)

  const qItem = buscaItem.trim().toLowerCase()
  const itensFiltrados = vitrine.filter((i) => {
    if (catFiltro === 'combos') return false
    if (catFiltro !== 'todos' && i.category_id !== catFiltro) return false
    if (!qItem) return true
    return i.name.toLowerCase().includes(qItem) || i.short_description.toLowerCase().includes(qItem)
  })
  const pacotesFiltrados = packages.filter((p) => {
    if (catFiltro !== 'todos' && catFiltro !== 'combos') return false
    if (!qItem) return true
    return p.name.toLowerCase().includes(qItem) || p.description.toLowerCase().includes(qItem)
  })

  const irPara = (e: 'itens' | 'fechar') => {
    setEtapa(e)
    window.scrollTo(0, 0)
  }

  // Enter num campo (busca, WhatsApp…) não pode registrar a venda sem querer
  const semEnter = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && e.target instanceof HTMLInputElement) e.preventDefault()
  }

  const novaVenda = () => {
    setPedidoCriado(null)
    irPara('itens')
    setCart([])
    setWhatsapp('')
    setName('')
    setSelectedCustomer(null)
    setRua('')
    setNumero('')
    setRef('')
    setDescontoTxt('')
    setTrocoTxt('')
    setNotes('')
    setErro('')
    if (mode === 'balcao') {
      setStatus('realizado')
      setPaid(true)
    } else {
      setStatus('aguardando_sinal')
      setPaid(false)
    }
    r.recarregar()
  }

  const finalizar = async (e: FormEvent) => {
    e.preventDefault()
    setErro('')
    if (cart.length === 0) return setErro('Adicione pelo menos 1 item ao pedido.')

    let address = 'Retirada no balcão'
    if (mode === 'delivery') {
      if (!name.trim()) return setErro('Informe o nome do cliente para delivery.')
      if (waDigits.length < 10) return setErro('Informe o WhatsApp com DDD do cliente.')
      if (rua.trim().length < 3) return setErro('Informe o endereço de entrega.')
      const end = [
        rua.trim(),
        selectedZone ? `${selectedZone.name}, ${selectedZone.city}` : '',
        numero.trim() ? `nº ${numero.trim()}` : '',
        ref.trim() ? `Ref.: ${ref.trim()}` : '',
      ].filter(Boolean).join(' · ')
      address = end
    }

    const changeFor = paymentMethod === 'dinheiro' ? (parsePreco(trocoTxt) ?? null) : null
    if (paymentMethod === 'dinheiro' && changeFor !== null && changeFor > 0 && changeFor < total) {
      return setErro('O valor para troco deve ser maior que o total do pedido.')
    }

    setSalvando(true)
    try {
      const criado = await createPdvOrder({
        customerId: selectedCustomer?.id,
        name: name.trim() || 'Consumidor balcão',
        whatsapp: waDigits,
        mode,
        address,
        rawAddress: rua.trim(),
        rawNumero: numero.trim(),
        rawRef: ref.trim(),
        zoneId: mode === 'delivery' && selectedZone ? selectedZone.id : null,
        deliveryFee,
        discount,
        notes,
        paymentMethod,
        changeFor,
        paid,
        status,
        items: cart.map((l) => ({
          item_id: l.item_id,
          package_id: l.package_id,
          name: l.name,
          qty: l.qty,
          unit_price: l.unit_price,
          details: l.details,
        })),
      })
      setPedidoCriado(criado)
      window.scrollTo(0, 0)
    } catch (err) {
      setErro(adminFriendly(err))
    } finally {
      setSalvando(false)
    }
  }

  if (pedidoCriado) {
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <div className="rounded-3xl border border-verde bg-card p-6 text-center shadow-sm">
          <CheckCircle2 size={44} className="mx-auto text-verde" />
          <h1 className="mt-3 text-2xl font-extrabold">Venda registrada!</h1>
          <p className="mt-1 text-sm text-suave">
            Pedido <b>#{pedidoCriado.id.slice(0, 8).toUpperCase()}</b> · {pedidoCriado.customers.name}
          </p>
          <p className="mt-2 text-2xl font-extrabold text-laranja">{brl(pedidoCriado.total)}</p>
          <p className="mt-1 text-xs text-suave">{pedidoCriado.address}</p>
        </div>

        <div className="space-y-2 rounded-2xl border border-linha bg-card p-4">
          {(() => {
            const mode = (settings.print_mode as PrintMode) || 'unico'
            const grupos = agruparItensPorSetor(pedidoCriado)
            const empresa = settings.company_name || 'TudoAi Delivery'
            const temSetores = grupos.length > 0 && mode !== 'unico'
            return (
              <>
                <button
                  type="button"
                  className="btn w-full gap-2"
                  onClick={() => imprimirCupom58mm(pedidoCriado, empresa, { mode })}
                >
                  <Printer size={18} /> {temSetores ? 'Imprimir tudo (Caixa + Setores)' : 'Imprimir cupom (58mm)'}
                </button>
                <a
                  className="btn-contorno w-full gap-2"
                  href={rawbtHref(pedidoCriado, empresa, { mode })}
                >
                  <Printer size={18} /> Imprimir direto no Android (RawBT)
                </a>
                {grupos.length > 0 && (
                  <div className="flex flex-wrap justify-center gap-1.5 pt-1">
                    {grupos.map((g) => (
                      <button
                        key={g.sector}
                        type="button"
                        onClick={() => imprimirCupom58mm(pedidoCriado, empresa, { sector: g.sector })}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-linha bg-creme px-3 text-xs font-bold"
                      >
                        <Printer size={13} /> {g.sector}
                      </button>
                    ))}
                  </div>
                )}
              </>
            )
          })()}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Link to={href(`/admin/pedidos/${pedidoCriado.id}`)} className="btn-contorno">
            Ver pedido
          </Link>
          <button type="button" onClick={novaVenda} className="btn">
            Nova venda (PDV)
          </button>
        </div>
      </div>
    )
  }

  const qtdTotal = cart.reduce((s, l) => s + l.qty, 0)
  const filtros: [string, string][] = [
    ['todos', 'Todos'],
    ...(packages.length > 0 ? [['combos', 'Combos'] as [string, string]] : []),
    ...cats.map((c) => [c.id, c.name] as [string, string]),
  ]
  const noPasso = (passo: 'itens' | 'fechar') => (etapa === passo ? '' : 'hidden lg:block')

  const passos = (key: string, nome: string, q: number) => (
    <div className="flex shrink-0 items-center gap-1">
      <button type="button" aria-label={`Diminuir ${nome}`} onClick={() => setQty(key, -1)} className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-linha bg-card"><Minus size={18} /></button>
      <span className="w-7 text-center font-extrabold" aria-live="polite">{q}</span>
      <button type="button" aria-label={`Aumentar ${nome}`} onClick={() => setQty(key, 1)} className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-laranja text-white"><Plus size={18} /></button>
    </div>
  )

  const produto = (key: string, nome: string, foto: string | null | undefined, legenda: string, q: number, acao: ReactNode) => {
    return (
      <li key={key} className={`flex items-center gap-3 rounded-xl border bg-card p-2 ${q > 0 ? 'border-laranja' : 'border-linha'}`}>
        <Foto path={foto} alt="" className="h-14 w-14 shrink-0 rounded-lg" />
        <div className="min-w-0 flex-1">
          <p className="line-clamp-3 text-sm font-extrabold leading-snug">{nome}</p>
          <p className="mt-0.5 text-sm font-bold text-suave">{legenda}</p>
        </div>
        {acao}
      </li>
    )
  }

  const botaoMais = (nome: string, onClick: () => void) => (
    <button type="button" aria-label={`Adicionar ${nome}`} onClick={onClick} className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-laranja text-white">
      <Plus size={20} />
    </button>
  )

  return (
    <>
      <div className="mb-3">
        {etapa === 'fechar' && (
          <button type="button" onClick={() => irPara('itens')} className="inline-flex min-h-[44px] items-center gap-1 text-sm font-bold text-laranja lg:hidden">
            <ArrowLeft size={16} /> Voltar aos produtos
          </button>
        )}
        <Link to={href('/admin/pedidos')} className={`min-h-[44px] items-center gap-1 text-sm font-bold text-laranja ${etapa === 'fechar' ? 'hidden lg:inline-flex' : 'inline-flex'}`}>
          <ArrowLeft size={16} /> Voltar para Pedidos
        </Link>
        <h1 className="text-2xl font-extrabold">{etapa === 'itens' ? 'PDV · Nova venda' : <><span className="lg:hidden">Fechar venda</span><span className="hidden lg:inline">PDV · Nova venda</span></>}</h1>
      </div>

      {/* grid-cols-1 + min-w-0: sem isso a fileira de categorias alarga a página no celular */}
      <form onSubmit={finalizar} onKeyDown={semEnter} className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
        <div className={`min-w-0 space-y-3 lg:col-span-7 ${noPasso('itens')}`}>
          <div className="segmento" role="group" aria-label="Tipo de venda">
            {([['balcao', 'Balcão', Store], ['delivery', 'Delivery', Bike]] as const).map(([k, t, Icone]) => (
              <button key={k} type="button" aria-pressed={mode === k} onClick={() => trocarModo(k)}>
                <span className="flex min-h-[28px] items-center justify-center gap-2"><Icone size={18} /> {t}</span>
              </button>
            ))}
          </div>

          <section aria-label="Produtos e combos" className="space-y-2.5">
            <label className="flex min-h-[46px] items-center gap-2.5 rounded-xl border border-linha bg-card px-3.5 focus-within:border-laranja">
              <Search size={18} className="shrink-0 text-suave" aria-hidden="true" />
              <input type="search" aria-label="Buscar produto" className="w-full min-w-0 bg-transparent text-base text-tinta outline-none placeholder:text-suave focus-visible:outline-none" placeholder="Buscar produto ou combo…" value={buscaItem} onChange={(e) => setBuscaItem(e.target.value)} />
            </label>
            <div className="sem-barra -mx-4 flex gap-2 overflow-x-auto px-4 py-0.5 lg:mx-0 lg:px-0" role="group" aria-label="Categorias">
              {filtros.map(([k, t]) => (
                <button key={k} type="button" aria-pressed={catFiltro === k} onClick={() => setCatFiltro(k)} className={`chip !min-h-[44px]${catFiltro === k ? ' chip-ativo' : ''}`}>{t}</button>
              ))}
            </div>

            <ul className="space-y-2 lg:max-h-[560px] lg:overflow-y-auto lg:pr-1">
              {pacotesFiltrados.map((p) => {
                const key = `pkg:${p.id}`
                const q = qtyOf(key)
                return produto(key, p.name, p.photo, `${brl(p.price)} · Combo`, q,
                  q > 0 ? passos(key, p.name, q) : botaoMais(p.name, () => addLine({ key, item_id: null, package_id: p.id, name: p.name, unit_price: p.price })))
              })}
              {itensFiltrados.map((i) => {
                const key = `item:${i.id}`
                if (temRegras(i)) {
                  // pode haver várias linhas do mesmo item, uma por combinação de escolhas
                  const q = cart.filter((l) => l.item_id === i.id).reduce((s, l) => s + l.qty, 0)
                  const legenda = `${i.price_from ? 'a partir de ' : ''}${brl(i.price)} · Opções${q > 0 ? ` · ${q} na venda` : ''}`
                  return produto(key, i.name, i.photos[0], legenda, q, botaoMais(i.name, () => setEscolhendo(i)))
                }
                const q = qtyOf(key)
                return produto(key, i.name, i.photos[0], brl(i.price), q,
                  q > 0 ? passos(key, i.name, q) : botaoMais(i.name, () => addLine({ key, item_id: i.id, package_id: null, name: i.name, unit_price: i.price })))
              })}
              {pacotesFiltrados.length === 0 && itensFiltrados.length === 0 && (
                <li className="p-4 text-center text-sm text-suave">Nenhum produto encontrado.</li>
              )}
            </ul>
          </section>

          {/* celular: total sempre à mão, acima das abas do painel */}
          {cart.length > 0 && (
            <div className="sticky bottom-[calc(64px+env(safe-area-inset-bottom))] lg:hidden">
              <button type="button" onClick={() => irPara('fechar')} className="btn !min-h-[56px] w-full !justify-between gap-3 !px-4 !text-base shadow-xl">
                <span>{qtdTotal} {qtdTotal === 1 ? 'item' : 'itens'} · {brl(itemsTotal)}</span>
                <span className="flex items-center gap-1">Continuar <ArrowRight size={18} /></span>
              </button>
            </div>
          )}
        </div>

        <div className={`min-w-0 space-y-4 lg:col-span-5 ${noPasso('fechar')}`}>
          {/* Cliente (busca pelo WhatsApp) */}
          <section className="space-y-3 rounded-2xl border border-linha bg-card p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-extrabold">Cliente</h2>
              {mode === 'balcao' && !selectedCustomer && (
                <button
                  type="button"
                  onClick={() => { setName('Consumidor balcão'); setWhatsapp('') }}
                  className="min-h-[44px] text-sm font-bold text-laranja underline"
                >
                  Venda rápida (sem cadastro)
                </button>
              )}
            </div>

            <div>
              <label htmlFor="pdv-wa" className="block text-sm font-bold">
                Buscar por WhatsApp {mode === 'balcao' ? '(opcional)' : '*'}
              </label>
              <div className="mt-1 flex gap-2">
                <input
                  id="pdv-wa"
                  type="tel"
                  inputMode="tel"
                  placeholder="Número ou nome"
                  className="campo mt-0 min-w-0 flex-1"
                  value={whatsapp}
                  onChange={(e) => {
                    const v = e.target.value
                    setWhatsapp(v)
                    if (selectedCustomer) setSelectedCustomer(null)
                    if (onlyDigits(v).length >= 10) buscarPorWhatsapp(v)
                  }}
                />
                <button
                  type="button"
                  onClick={() => buscarPorWhatsapp()}
                  aria-label="Buscar cliente"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-linha bg-card"
                >
                  <Search size={18} />
                </button>
              </div>

              {sugestoesClientes.length > 0 && (
                <ul className="mt-1.5 divide-y divide-linha rounded-xl border border-linha bg-creme">
                  {sugestoesClientes.map((c) => (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => aplicarCliente(c)}
                        className="flex min-h-[44px] w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-card"
                      >
                        <span>
                          <b>{c.name}</b> · <span className="text-suave">{onlyDigits(c.whatsapp)}</span>
                        </span>
                        <span className="text-xs font-bold text-laranja">Selecionar</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {selectedCustomer && (
                <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-verde/40 bg-verde/10 px-3 py-2 text-xs">
                  <span className="flex items-center gap-1.5 font-bold text-verde">
                    <UserCheck size={15} />
                    Cliente encontrado: {selectedCustomer.name} ({selectedCustomer.n_pedidos} {selectedCustomer.n_pedidos === 1 ? 'pedido' : 'pedidos'})
                  </span>
                  <button
                    type="button"
                    onClick={() => { setSelectedCustomer(null); setName(''); setWhatsapp(''); setRua(''); setNumero(''); setRef('') }}
                    className="min-h-[44px] shrink-0 px-1 font-bold underline"
                  >
                    Limpar
                  </button>
                </div>
              )}
            </div>

            <div>
              <label htmlFor="pdv-nome" className="block text-sm font-bold">
                Nome {mode === 'balcao' ? '(opcional)' : '*'}
              </label>
              <input
                id="pdv-nome"
                className="campo"
                placeholder="Nome do cliente"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            {mode === 'delivery' && (
              <div className="space-y-3 border-t border-linha pt-3">
                <div>
                  <label htmlFor="pdv-bairro" className="block text-sm font-bold">Bairro / Taxa de entrega</label>
                  <select
                    id="pdv-bairro"
                    className="campo"
                    value={zoneId}
                    onChange={(e) => setZoneId(e.target.value)}
                  >
                    {zones.length === 0 && <option value="">Sem taxa cadastrada (R$ 0,00)</option>}
                    {zones.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.name} ({z.city}) — {z.fee > 0 ? brl(z.fee) : 'Grátis'}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label htmlFor="pdv-rua" className="block text-sm font-bold">Rua / Endereço *</label>
                    <input
                      id="pdv-rua"
                      className="campo"
                      placeholder="Rua, avenida, travessa..."
                      value={rua}
                      onChange={(e) => setRua(e.target.value)}
                    />
                  </div>
                  <div>
                    <label htmlFor="pdv-num" className="block text-sm font-bold">Número</label>
                    <input
                      id="pdv-num"
                      className="campo"
                      placeholder="Ex.: 120"
                      value={numero}
                      onChange={(e) => setNumero(e.target.value)}
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="pdv-ref" className="block text-sm font-bold">Complemento / Referência</label>
                  <input
                    id="pdv-ref"
                    className="campo"
                    placeholder="Casa 2, apto, em frente ao mercado..."
                    value={ref}
                    onChange={(e) => setRef(e.target.value)}
                  />
                </div>
              </div>
            )}
          </section>

          <section className="space-y-4 rounded-2xl border border-linha bg-card p-4">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-extrabold">
                <ShoppingBag size={18} className="text-laranja" /> Resumo do pedido
              </h2>
              {cart.length > 0 && (
                <button type="button" onClick={() => setCart([])} className="min-h-[44px] text-sm font-bold text-coral underline">
                  Limpar itens
                </button>
              )}
            </div>

            {cart.length === 0 ? (
              <p className="rounded-xl border border-dashed border-linha p-6 text-center text-sm text-suave">
                Nenhum produto na venda ainda.
              </p>
            ) : (
              <ul className="divide-y divide-linha">
                {cart.map((l) => (
                  <li key={l.key} className="py-2.5 text-sm">
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 font-bold">{l.name}{l.details && <span className="block text-xs font-normal">{l.details}</span>}<span className="block text-xs font-normal text-suave">{brl(l.unit_price)} cada</span></p>
                      <span className="shrink-0 font-extrabold">{brl(l.unit_price * l.qty)}</span>
                    </div>
                    <div className="mt-1 flex items-center justify-between">
                      {passos(l.key, l.name, l.qty)}
                      <button type="button" aria-label={`Remover ${l.name}`} onClick={() => setCart((prev) => prev.filter((x) => x.key !== l.key))} className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-suave hover:text-coral">
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <div className="grid grid-cols-1 gap-3 border-t border-linha pt-3 min-[420px]:grid-cols-2">
              <div>
                <label htmlFor="pdv-desc" className="block text-xs font-bold text-suave">Desconto (R$)</label>
                <input
                  id="pdv-desc"
                  inputMode="decimal"
                  placeholder="0,00"
                  className="campo mt-1"
                  value={descontoTxt}
                  onChange={(e) => setDescontoTxt(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="pdv-status" className="block text-xs font-bold text-suave">Status inicial</label>
                <select
                  id="pdv-status"
                  className="campo mt-1"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as BookingStatus)}
                >
                  {STATUS_OPCOES.map(([k, label]) => (
                    <option key={k} value={k}>{label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <p className="mb-1.5 text-xs font-bold text-suave">Forma de pagamento</p>
              <div className="grid grid-cols-2 gap-2">
                {PAGAMENTOS.map(([k, t, Icone]) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={paymentMethod === k}
                    onClick={() => setPaymentMethod(k)}
                    className={`flex min-h-[52px] items-center gap-2 rounded-xl border p-2 text-left text-sm font-extrabold transition ${
                      paymentMethod === k ? 'border-laranja bg-laranja/10 ring-1 ring-laranja' : 'border-linha bg-creme'
                    }`}
                  >
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${paymentMethod === k ? 'bg-laranja text-white' : 'bg-card'}`}><Icone size={20} /></span>
                    {t}
                  </button>
                ))}
              </div>
              {paymentMethod === 'dinheiro' && (
                <div className="mt-2">
                  <label htmlFor="pdv-troco" className="block text-xs font-bold text-suave">Troco para (R$, opcional)</label>
                  <input
                    id="pdv-troco"
                    inputMode="decimal"
                    placeholder="Ex.: 100,00"
                    className="campo mt-1"
                    value={trocoTxt}
                    onChange={(e) => setTrocoTxt(e.target.value)}
                  />
                </div>
              )}
            </div>

            <label className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-linha bg-creme px-3 py-2.5 text-sm font-bold">
              <input
                type="checkbox"
                className="h-6 w-6 shrink-0 accent-laranja"
                checked={paid}
                onChange={(e) => setPaid(e.target.checked)}
              />
              Pagamento já recebido (dar baixa)
            </label>

            <div>
              <label htmlFor="pdv-obs" className="block text-xs font-bold text-suave">Observações (opcional)</label>
              <textarea
                id="pdv-obs"
                rows={2}
                className="campo mt-1"
                placeholder="Ex.: sem gelo, cliente pediu sacola..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <div className="space-y-1 border-t border-linha pt-3 text-sm">
              <div className="flex justify-between"><span>Itens</span><span>{brl(itemsTotal)}</span></div>
              {mode === 'delivery' && (
                <div className="flex justify-between"><span>Entrega</span><span>{deliveryFee > 0 ? brl(deliveryFee) : 'Grátis'}</span></div>
              )}
              {discount > 0 && (
                <div className="flex justify-between font-bold text-verde"><span>Desconto</span><span>− {brl(discount)}</span></div>
              )}
              <div className="flex justify-between pt-1 text-xl font-extrabold">
                <span>Total</span>
                <span className="text-laranja">{brl(total)}</span>
              </div>
            </div>
          </section>

          <div className="sticky bottom-[calc(56px+env(safe-area-inset-bottom))] space-y-2 bg-creme py-2 lg:static lg:py-0">
            {erro && <p role="alert" className="rounded-xl bg-coral/15 p-3 text-sm font-bold text-coral">{erro}</p>}
            <button type="submit" disabled={salvando || cart.length === 0} className="btn !min-h-[52px] w-full !text-base disabled:opacity-50">
              {salvando ? 'Registrando venda…' : `Finalizar venda · ${brl(total)}`}
            </button>
          </div>
        </div>
      </form>

      {escolhendo && (
        <JanelaOpcoes item={escolhendo} onClose={() => setEscolhendo(null)} onAdd={(sel, qty, preco, detalhes) => adicionarComOpcoes(escolhendo, sel, qty, preco, detalhes)} />
      )}
    </>
  )
}
