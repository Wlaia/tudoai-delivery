import { useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Bike, CheckCircle2, Minus, Plus, Printer, Search, ShoppingBag, Store, Trash2, UserCheck } from 'lucide-react'
import { Foto } from '@/components/Foto'
import { useStore } from '@/features/store/StoreContext'
import { brl, onlyDigits } from '@/lib/format'
import { parsePreco } from '@/lib/opcoes'
import { imprimirCupom58mm, rawbtHref } from '@/lib/printer'
import type { BookingStatus, PaymentMethod } from '@/types'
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
}

const PAGAMENTOS: [PaymentMethod, string, string][] = [
  ['pix_maquininha', 'Pix', 'Maquininha / QR'],
  ['credito', 'Crédito', 'Cartão'],
  ['debito', 'Débito', 'Cartão'],
  ['dinheiro', 'Dinheiro', 'Com troco'],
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

export function Pdv() {
  const { href } = useStore()
  const { settings } = useConfig()
  const r = useAsync(carregarDadosPdv)

  const [mode, setMode] = useState<'balcao' | 'delivery'>('balcao')
  const [whatsapp, setWhatsapp] = useState('')
  const [name, setName] = useState('')
  const [selectedCustomer, setSelectedCustomer] = useState<ClienteAdmin | null>(null)
  const [rua, setRua] = useState('')
  const [numero, setNumero] = useState('')
  const [ref, setRef] = useState('')
  const [zoneId, setZoneId] = useState('')

  const [catFiltro, setCatFiltro] = useState<string>('todos')
  const [buscaItem, setBuscaItem] = useState('')
  const [cart, setCart] = useState<PdvCartLine[]>([])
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

  const addLine = (line: Omit<PdvCartLine, 'qty'>) => {
    setCart((prev) => {
      const idx = prev.findIndex((l) => l.key === line.key)
      if (idx >= 0) return prev.map((l, i) => (i === idx ? { ...l, qty: l.qty + 1 } : l))
      return [...prev, { ...line, qty: 1 }]
    })
  }

  const setQty = (key: string, delta: number) => {
    setCart((prev) => prev.map((l) => (l.key === key ? { ...l, qty: l.qty + delta } : l)).filter((l) => l.qty > 0))
  }

  const qtyOf = (key: string) => cart.find((l) => l.key === key)?.qty ?? 0

  const selectedZone = zones.find((z) => z.id === zoneId) ?? null
  const deliveryFee = mode === 'delivery' ? (selectedZone?.fee ?? 0) : 0
  const itemsTotal = cart.reduce((s, l) => s + l.unit_price * l.qty, 0)
  const discount = Math.max(0, parsePreco(descontoTxt) ?? 0)
  const total = Math.max(0, itemsTotal + deliveryFee - discount)

  const qItem = buscaItem.trim().toLowerCase()
  const itensFiltrados = items.filter((i) => {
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

  const novaVenda = () => {
    setPedidoCriado(null)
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
        })),
      })
      setPedidoCriado(criado)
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
          <button
            type="button"
            className="btn w-full gap-2"
            onClick={() => imprimirCupom58mm(pedidoCriado, settings.company_name || 'TudoAi Delivery')}
          >
            <Printer size={18} /> Imprimir cupom (58mm)
          </button>
          <a
            className="btn-contorno w-full gap-2"
            href={rawbtHref(pedidoCriado, settings.company_name || 'TudoAi Delivery')}
          >
            <Printer size={18} /> Imprimir direto no Android (RawBT)
          </a>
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

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <Link to={href('/admin/pedidos')} className="inline-flex items-center gap-1 text-xs font-bold text-laranja">
            <ArrowLeft size={14} /> Voltar para Pedidos
          </Link>
          <Titulo>PDV · Balcão e WhatsApp</Titulo>
        </div>
      </div>

      <form onSubmit={finalizar} className="grid gap-5 lg:grid-cols-12">
        {/* Coluna esquerda: Tipo de venda, Cliente e Catálogo */}
        <div className="space-y-4 lg:col-span-7">
          {/* Tipo de venda */}
          <section className="rounded-2xl border border-linha bg-card p-4">
            <h2 className="mb-2 text-base font-extrabold">Tipo de venda</h2>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => trocarModo('balcao')}
                className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-2 px-3 text-sm font-extrabold transition ${
                  mode === 'balcao' ? 'border-laranja bg-laranja/10 text-laranja' : 'border-linha bg-creme text-tinta'
                }`}
              >
                <Store size={18} /> Balcão
              </button>
              <button
                type="button"
                onClick={() => trocarModo('delivery')}
                className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-2 px-3 text-sm font-extrabold transition ${
                  mode === 'delivery' ? 'border-laranja bg-laranja/10 text-laranja' : 'border-linha bg-creme text-tinta'
                }`}
              >
                <Bike size={18} /> Delivery (WhatsApp)
              </button>
            </div>
          </section>

          {/* Cliente (busca pelo WhatsApp) */}
          <section className="space-y-3 rounded-2xl border border-linha bg-card p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-extrabold">Cliente</h2>
              {mode === 'balcao' && !selectedCustomer && (
                <button
                  type="button"
                  onClick={() => { setName('Consumidor balcão'); setWhatsapp('') }}
                  className="text-xs font-bold text-laranja underline"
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
                  placeholder="(24) 99999-9999 ou nome"
                  className="campo mt-0 flex-1"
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
                  className="btn-contorno shrink-0 gap-1.5 px-4"
                >
                  <Search size={16} /> Buscar
                </button>
              </div>

              {sugestoesClientes.length > 0 && (
                <ul className="mt-1.5 divide-y divide-linha rounded-xl border border-linha bg-creme">
                  {sugestoesClientes.map((c) => (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => aplicarCliente(c)}
                        className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-card"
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
                    className="font-bold underline"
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

          {/* Catálogo de produtos */}
          <section className="space-y-3 rounded-2xl border border-linha bg-card p-4">
            <h2 className="text-base font-extrabold">Produtos e combos</h2>
            <input
              type="search"
              aria-label="Buscar produto"
              className="campo mt-0"
              placeholder="Buscar produto ou combo…"
              value={buscaItem}
              onChange={(e) => setBuscaItem(e.target.value)}
            />
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setCatFiltro('todos')}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold ${catFiltro === 'todos' ? 'bg-tinta text-creme' : 'border border-linha bg-creme text-tinta'}`}
              >
                Todos
              </button>
              {packages.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCatFiltro('combos')}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold ${catFiltro === 'combos' ? 'bg-tinta text-creme' : 'border border-linha bg-creme text-tinta'}`}
                >
                  Combos
                </button>
              )}
              {cats.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCatFiltro(c.id)}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold ${catFiltro === c.id ? 'bg-tinta text-creme' : 'border border-linha bg-creme text-tinta'}`}
                >
                  {c.name}
                </button>
              ))}
            </div>

            <ul className="max-h-[420px] space-y-1.5 overflow-y-auto pr-1">
              {pacotesFiltrados.map((p) => {
                const key = `pkg:${p.id}`
                const q = qtyOf(key)
                return (
                  <li key={key} className="flex items-center gap-2.5 rounded-xl border border-linha bg-creme p-2">
                    <Foto path={p.photo} alt="" className="h-11 w-11 shrink-0 rounded-lg" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-extrabold">{p.name}</p>
                      <p className="text-xs font-bold text-laranja">{brl(p.price)} · Combo</p>
                    </div>
                    {q === 0 ? (
                      <button
                        type="button"
                        onClick={() => addLine({ key, item_id: null, package_id: p.id, name: p.name, unit_price: p.price })}
                        className="inline-flex h-9 items-center gap-1 rounded-full bg-laranja px-3 text-xs font-extrabold text-white"
                      >
                        <Plus size={14} /> Add
                      </button>
                    ) : (
                      <div className="flex items-center gap-1">
                        <button type="button" onClick={() => setQty(key, -1)} className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-linha bg-card"><Minus size={14} /></button>
                        <span className="w-6 text-center text-sm font-extrabold">{q}</span>
                        <button type="button" onClick={() => setQty(key, 1)} className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-laranja text-white"><Plus size={14} /></button>
                      </div>
                    )}
                  </li>
                )
              })}

              {itensFiltrados.map((i) => {
                const key = `item:${i.id}`
                const q = qtyOf(key)
                const preco = i.promo_price != null && i.promo_price > 0 ? i.promo_price : i.price
                return (
                  <li key={key} className="flex items-center gap-2.5 rounded-xl border border-linha bg-creme p-2">
                    <Foto path={i.photos[0]} alt="" className="h-11 w-11 shrink-0 rounded-lg" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-extrabold">{i.name}</p>
                      <p className="text-xs font-bold text-suave">{brl(preco)}</p>
                    </div>
                    {q === 0 ? (
                      <button
                        type="button"
                        onClick={() => addLine({ key, item_id: i.id, package_id: null, name: i.name, unit_price: preco })}
                        className="inline-flex h-9 items-center gap-1 rounded-full bg-laranja px-3 text-xs font-extrabold text-white"
                      >
                        <Plus size={14} /> Add
                      </button>
                    ) : (
                      <div className="flex items-center gap-1">
                        <button type="button" onClick={() => setQty(key, -1)} className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-linha bg-card"><Minus size={14} /></button>
                        <span className="w-6 text-center text-sm font-extrabold">{q}</span>
                        <button type="button" onClick={() => setQty(key, 1)} className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-laranja text-white"><Plus size={14} /></button>
                      </div>
                    )}
                  </li>
                )
              })}

              {pacotesFiltrados.length === 0 && itensFiltrados.length === 0 && (
                <li className="p-4 text-center text-sm text-suave">Nenhum produto encontrado.</li>
              )}
            </ul>
          </section>
        </div>

        {/* Coluna direita: Resumo, Pagamento e Finalizar */}
        <div className="space-y-4 lg:col-span-5">
          <section className="sticky top-4 space-y-4 rounded-2xl border border-linha bg-card p-4">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-extrabold">
                <ShoppingBag size={18} className="text-laranja" /> Resumo do pedido
              </h2>
              {cart.length > 0 && (
                <button type="button" onClick={() => setCart([])} className="text-xs font-bold text-coral underline">
                  Limpar itens
                </button>
              )}
            </div>

            {cart.length === 0 ? (
              <p className="rounded-xl border border-dashed border-linha p-6 text-center text-sm text-suave">
                Adicione produtos do catálogo ao lado.
              </p>
            ) : (
              <ul className="divide-y divide-linha">
                {cart.map((l) => (
                  <li key={l.key} className="flex items-center justify-between gap-2 py-2 text-sm">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold">{l.qty}× {l.name}</p>
                      <p className="text-xs text-suave">{brl(l.unit_price)} cada</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-extrabold">{brl(l.unit_price * l.qty)}</span>
                      <button
                        type="button"
                        aria-label={`Remover ${l.name}`}
                        onClick={() => setCart((prev) => prev.filter((x) => x.key !== l.key))}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-full text-suave hover:text-coral"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <div className="grid grid-cols-2 gap-3 border-t border-linha pt-3">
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
                {PAGAMENTOS.map(([k, t, sub]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setPaymentMethod(k)}
                    className={`rounded-xl border p-2 text-left transition ${
                      paymentMethod === k ? 'border-laranja bg-laranja/10' : 'border-linha bg-creme'
                    }`}
                  >
                    <p className="text-sm font-extrabold">{t}</p>
                    <p className="text-[11px] text-suave">{sub}</p>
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

            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-linha bg-creme px-3 py-2.5 text-sm font-bold">
              <input
                type="checkbox"
                className="h-4 w-4 accent-laranja"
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

            {erro && <p role="alert" className="rounded-xl bg-coral/15 p-3 text-sm font-bold text-coral">{erro}</p>}

            <button type="submit" disabled={salvando || cart.length === 0} className="btn w-full">
              {salvando ? 'Registrando venda…' : `Finalizar venda · ${brl(total)}`}
            </button>
          </section>
        </div>
      </form>
    </>
  )
}
