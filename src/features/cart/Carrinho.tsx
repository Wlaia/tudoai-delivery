import { useEffect, useMemo, useState, type ComponentType, type FormEvent } from 'react'
import { Banknote, CreditCard, WalletCards } from 'lucide-react'
import { IconePix } from '@/components/IconePix'
import { Link, useNavigate } from 'react-router-dom'
import { ComCatalogo, Vazio } from '@/components/Estados'
import { guardarPedido } from '@/lib/meusPedidos'
import { buscarCep, formatarEndereco, maskCep, zonaDoEndereco } from '@/lib/cep'
import { createBooking, friendlyError, loadAvailability } from '@/lib/api'
import { comEscolhas, brl, formatPagamento, isValidWhatsapp, todayISO, waLink } from '@/lib/format'
import { friendlyCustomerError } from '@/lib/customerApi'
import { horaCurta, lojaAberta, useAgora } from '@/lib/horario'
import { problemaPin } from '@/lib/pin'
import { cartTotals, sinalBuffet, itemNeeds, unavailableItems, temFreteGratis, faltaParaFreteGratis, atingiuPedidoMinimo, faltaParaPedidoMinimo } from '@/lib/pricing'
import { descreverSelecao, precoUnitario, validarSelecao } from '@/lib/opcoes'
import type { Catalog, PaymentMethod } from '@/types'
import { useCustomer } from '@/features/customer/CustomerContext'
import { useStore } from '@/features/store/StoreContext'
import { useCart } from './CartContext'
import { CampoCupom, type Cupom } from './CampoCupom'

function Erro({ id, msg }: { id: string; msg?: string }) {
  return msg ? <p id={id} role="alert" className="mt-1 text-sm font-bold text-coral" style={{ color: '#B3261E' }}>{msg}</p> : null
}

const horaAgora = () => {
  const d = new Date()
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

const PAGAMENTOS: { id: PaymentMethod; label: string; desc: string; Icone: ComponentType<{ size?: number }> }[] = [
  { id: 'pix_maquininha', label: 'Pix na maquininha', desc: 'Pague por QR na entrega', Icone: IconePix },
  { id: 'credito', label: 'Crédito', desc: 'Maquininha na entrega', Icone: CreditCard },
  { id: 'debito', label: 'Débito', desc: 'Maquininha na entrega', Icone: WalletCards },
  { id: 'dinheiro', label: 'Dinheiro', desc: 'Com opção de troco', Icone: Banknote },
]

function Pedido({ c }: { c: Catalog }) {
  const { lines, setQty, remove, clear } = useCart()
  const { store, href } = useStore()
  const { session, entrar, sair, atualizarHistorico } = useCustomer()
  const nav = useNavigate()
  const hoje = todayISO()
  const agora = useAgora()
  const aberta = lojaAberta(c.settings.opens_at, c.settings.closes_at, agora)
  const eta = c.settings.delivery_eta || '30–50 min'
  const [f, setF] = useState({
    name: session?.customer.name ?? '',
    whatsapp: session?.customer.whatsapp ?? '',
    modo: 'entrega' as 'entrega' | 'retirada',
    address: session?.customer.address ?? '',
    zoneId: session?.customer.zone_id ?? '',
    notes: '', website: '',
    numero: session?.customer.numero ?? '',
    ref: session?.customer.ref ?? '',
    paymentMethod: 'pix_maquininha' as PaymentMethod, changeFor: '',
  })
  const [abrirLogin, setAbrirLogin] = useState(false)
  const [loginWhats, setLoginWhats] = useState('')
  const [loginPin, setLoginPin] = useState('')
  const [loginErro, setLoginErro] = useState('')
  const [salvarCadastro, setSalvarCadastro] = useState(false)
  const [novoPin, setNovoPin] = useState('')
  const [erros, setErros] = useState<Record<string, string>>({})
  const [envio, setEnvio] = useState<{ status: 'idle' | 'enviando'; erro?: string }>({ status: 'idle' })
  const [disp, setDisp] = useState<Record<string, number> | null>(null)
  const [cupom, setCupom] = useState<Cupom | null>(null)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }))

  useEffect(() => {
    if (!session) return
    setF((s) => ({
      ...s,
      name: s.name || session.customer.name,
      whatsapp: s.whatsapp || session.customer.whatsapp,
      zoneId: s.zoneId || session.customer.zone_id || '',
      address: s.address || session.customer.address,
      numero: s.numero || session.customer.numero,
      ref: s.ref || session.customer.ref,
    }))
  }, [session])

  const fazerLogin = async () => {
    setLoginErro('')
    try {
      await entrar(loginWhats, loginPin)
      setAbrirLogin(false)
      setLoginPin('')
    } catch (err) {
      setLoginErro(friendlyCustomerError(err))
    }
  }

  useEffect(() => {
    setDisp(null)
    let vivo = true
    loadAvailability(hoje, c, store?.id).then((d) => vivo && setDisp(d), () => vivo && setDisp(null))
    return () => { vivo = false }
  }, [hoje, c, store?.id])

  const zona = c.zones.find((z) => z.id === f.zoneId)
  const pct = Number(c.settings.deposit_percent ?? 30)
  const linhas = useMemo(() => lines.map((l) => {
    if (l.kind === 'package') return { ...l, erro: null as string | null }
    const item = c.items.find((i) => i.id === l.id)
    if (item === undefined) return { ...l, erro: 'Este item não está mais disponível.' }
    const sel = l.sel ?? {}
    return { ...l, price: precoUnitario(item, sel) ?? l.price, details: descreverSelecao(item, sel), erro: validarSelecao(item, sel, l.qty) }
  }), [lines, c])

  const gratis = f.modo === 'entrega' && temFreteGratis(linhas)
  const taxa = f.modo === 'retirada' ? 0 : gratis ? 0 : zona?.fee ?? 0
  const minimoOk = atingiuPedidoMinimo(linhas)
  const faltaMinimo = faltaParaPedidoMinimo(linhas)
  const podeQty = (l: (typeof linhas)[number], qty: number) => {
    const item = c.items.find((i) => i.id === l.id)
    return qty >= 1 && qty <= 50 && (l.kind === 'package' || item === undefined || l.erro === null || validarSelecao(item, l.sel ?? {}, qty) === null)
  }
  const fixo = sinalBuffet(linhas, c, pct)
  const t = cartTotals(linhas, taxa, pct, fixo)
  const faltam = useMemo(() => (disp ? unavailableItems(itemNeeds(lines, c.packages), disp) : []), [disp, lines, c.packages])
  const linhaIndisp = (l: (typeof linhas)[number]) => Object.keys(itemNeeds([l], c.packages)).some((id) => faltam.includes(id))
  const trocoNum = Number(f.changeFor.replace(',', '.')) || 0
  // o cupom desconta só os itens; a entrega grátis continua contando o valor antes dele
  const desconto = cupom ? Math.min(cupom.desconto, t.items) : 0
  const total = Math.round((t.total - desconto) * 100) / 100

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    if (!aberta) return
    const er: Record<string, string> = {}
    if (f.name.trim().length < 2) er.nome = 'Informe seu nome.'
    if (!isValidWhatsapp(f.whatsapp)) er.whatsapp = 'Informe um WhatsApp válido com DDD.'
    if (f.modo === 'entrega') {
      if (f.address.trim().length < 3) er.endereco = 'Informe o endereço de entrega.'
      if (!f.numero.trim()) er.numero = 'Informe o número.'
      if (!f.zoneId) er.bairro = 'Escolha o bairro.'
    }
    if (f.paymentMethod === 'dinheiro' && f.changeFor.trim() !== '' && trocoNum < total) {
      er.troco = `O valor para troco deve ser maior ou igual a ${brl(total)}.`
    }
    const pinRuim = !session && salvarCadastro ? problemaPin(novoPin, f.whatsapp) : null
    if (pinRuim) er.pin = pinRuim
    if (!minimoOk) er.itens = 'O pedido mínimo é de R$ 20. Adicione mais itens ao pedido.'
    if (faltam.length) er.itens = 'Alguns itens estão indisponíveis no momento.'
    const ruim = linhas.find((l) => l.erro)
    if (ruim) er.itens = 'Há um item com uma escolha incompleta. Ajuste as opções dele no catálogo.'
    setErros(er)
    if (Object.keys(er).length) {
      // O primeiro erro precisa ficar visivel: sem rolar ate ele, o toque em
      // "Enviar pedido" parecia nao fazer nada (o erro ficava fora da tela).
      // Nem todo erro tem um campo: "itens" aparece em #erro-itens e
      // "bairro" em #erro-bairro; os demais usam #campo-<chave>.
      const chave = Object.keys(er)[0]
      const alvo = document.getElementById(chave === 'itens' ? 'erro-itens' : chave === 'bairro' ? 'erro-bairro' : `campo-${chave}`)
      alvo?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      if (alvo instanceof HTMLInputElement || alvo instanceof HTMLTextAreaElement || alvo instanceof HTMLSelectElement) alvo.focus({ preventScroll: true })
      return
    }
    setEnvio({ status: 'enviando' })
    try {
      const token = await createBooking({
        name: f.name.trim(),
        whatsapp: f.whatsapp,
        date: hoje,
        time: horaAgora(),
        address: f.modo === 'retirada' ? 'Retirada no local' : [f.address.trim(), `nº ${f.numero.trim()}`, f.ref ? `Ref.: ${f.ref.trim()}` : ''].filter(Boolean).join(' - '),
        zoneId: f.modo === 'entrega' ? f.zoneId : null,
        guests: null,
        notes: f.notes.trim(),
        lines,
        honeypot: f.website,
        paymentMethod: f.paymentMethod,
        changeFor: f.paymentMethod === 'dinheiro' && trocoNum > 0 ? trocoNum : null,
        demoFee: taxa,
        demoDepositPercent: pct,
        demoDeposit: fixo ?? undefined,
        demoEta: eta,
        storeId: store?.id,
        pin: !session && salvarCadastro ? novoPin : undefined,
        session: session?.token,
        coupon: cupom?.codigo,
        savePin: !session && salvarCadastro,
        rawAddress: f.modo === 'entrega' ? f.address.trim() : undefined,
        rawNumero: f.modo === 'entrega' ? f.numero.trim() : undefined,
        rawRef: f.modo === 'entrega' ? f.ref.trim() : undefined,
      })
      if (!session && salvarCadastro) {
        await entrar(f.whatsapp, novoPin).catch(() => {})
      } else if (session) {
        void atualizarHistorico().catch(() => {})
      }
      guardarPedido(token, hoje, undefined, Date.now(), store?.slug ?? 'tudoai')
      clear()
      nav(href(`/pedido/${token}`), { state: { novo: true } })
    } catch (err) { setEnvio({ status: 'idle', erro: friendlyError(err) }) }
  }

  if (!lines.length) return (
    <main className="mx-auto max-w-md px-5 py-16">
      <Vazio>Seu pedido está vazio. <Link to={href('/catalogo')} className="font-bold text-laranja underline">Ver o catálogo</Link></Vazio>
    </main>
  )

  const campo = (id: string, label: string, input: React.ReactNode, extra?: React.ReactNode) => (
    <>
      <label htmlFor={`campo-${id}`} className="block font-bold">{label}
        {input}
        {extra}
      </label>
      <Erro id={`erro-${id}`} msg={erros[id]} />
    </>
  )

  const pagResumo = formatPagamento(f.paymentMethod, trocoNum > 0 ? trocoNum : null)

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:px-5">
      <h1 className="text-3xl font-black uppercase tracking-tight">Sua sacola</h1>
      <Erro id="erro-itens" msg={erros.itens} />
      <ul className="mt-4 space-y-3">
        {linhas.map((l) => (
          <li key={l.key} className="card-festa p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-bold">{l.name}</p>
                {l.details && <p className="text-sm text-suave">{l.details}</p>}
                <p className="text-sm text-suave">{brl(l.price)} cada</p>
              </div>
              <button type="button" className="text-sm font-bold text-coral" onClick={() => remove(l.key)} aria-label={`Remover ${l.name}`}>Remover</button>
            </div>
            {l.erro && <p role="alert" className="mt-1 text-sm font-bold text-coral">{l.erro} Remova o item e adicione de novo. <Link className="underline" to={href(`/item/${l.id}`)}>Escolher de novo</Link></p>}
            <div className="mt-2 flex items-center gap-2">
              <button type="button" aria-label="Diminuir" disabled={!podeQty(l, l.qty - 1)} onClick={() => setQty(l.key, l.qty - 1)} className="flex h-11 w-11 items-center justify-center rounded-full border border-linha bg-card text-xl font-bold disabled:opacity-40">−</button>
              <span aria-live="polite" className="w-10 text-center font-bold">{l.qty}</span>
              <button type="button" aria-label="Aumentar" disabled={!podeQty(l, l.qty + 1)} onClick={() => setQty(l.key, l.qty + 1)} className="flex h-11 w-11 items-center justify-center rounded-full border border-linha bg-card text-xl font-bold disabled:opacity-40">+</button>
              <span className="ml-auto font-extrabold">{brl(l.price * l.qty)}</span>
            </div>
            {linhaIndisp(l) && <p role="alert" className="mt-1 text-sm font-bold text-coral">Indisponível no momento.</p>}
          </li>
        ))}
      </ul>

      <form onSubmit={enviar} className="mt-8 space-y-4" noValidate>
        <h2 className="text-2xl font-black uppercase tracking-tight">Dados do pedido</h2>

        {session ? (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-verde/40 bg-verde/10 px-4 py-3 text-sm">
            <span>Conectado como <b>{session.customer.name}</b></span>
            <button type="button" onClick={sair} className="font-bold underline">Trocar conta</button>
          </div>
        ) : (
          <div className="rounded-2xl border border-linha bg-card p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold">Já tem cadastro?</span>
              <button type="button" onClick={() => setAbrirLogin((v) => !v)} className="text-sm font-extrabold text-laranja underline">
                {abrirLogin ? 'Fechar' : 'Entrar com telefone e PIN'}
              </button>
            </div>
            {abrirLogin && (
              <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_130px_auto]">
                <input type="tel" className="campo mt-0" value={loginWhats} onChange={(e) => setLoginWhats(e.target.value)} placeholder="WhatsApp com DDD" />
                <input type="password" inputMode="numeric" maxLength={6} className="campo mt-0" value={loginPin} onChange={(e) => setLoginPin(e.target.value.replace(/\D/g, ''))} placeholder="PIN" />
                <button type="button" onClick={() => void fazerLogin()} className="btn">Entrar</button>
                {loginErro && <p role="alert" className="text-xs font-bold text-coral sm:col-span-3" style={{ color: '#B3261E' }}>{loginErro}</p>}
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-between gap-3 rounded-2xl border border-linha bg-card px-4 py-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-suave">Tempo de espera estimado</p>
            <p className="font-titulo text-lg font-extrabold text-tinta">
              {f.modo === 'entrega' ? `Entrega em ${eta}` : 'Retirada pronta em ~20–30 min'}
            </p>
          </div>
          <span className="selo-destaque shrink-0">Hoje</span>
        </div>

        {campo('nome', 'Seu nome', <input id="campo-nome" className="campo" value={f.name} onChange={set('name')} autoComplete="name" placeholder="Seu nome" />)}
        {campo('whatsapp', 'WhatsApp', <input id="campo-whatsapp" className="campo" type="tel" value={f.whatsapp} onChange={set('whatsapp')} autoComplete="tel" placeholder="(24) 99999-9999" />)}

        <div>
          <span className="mb-1 block text-sm font-bold">Como quer receber?</span>
          <div className="segmento" role="group" aria-label="Modo de recebimento">
            <button type="button" aria-pressed={f.modo === 'entrega'} onClick={() => setF((s) => ({ ...s, modo: 'entrega' }))}>Entrega</button>
            <button type="button" aria-pressed={f.modo === 'retirada'} onClick={() => setF((s) => ({ ...s, modo: 'retirada' }))}>Retirada no local</button>
          </div>
          {f.modo === 'retirada' && <p className="mt-1 text-sm text-suave">Retirada no endereço da loja ({c.settings.address}), sem taxa.</p>}
        </div>

        {f.modo === 'entrega' && (
          <>
            <label htmlFor="campo-bairro" className="block font-bold">Bairro ou local de entrega (define a taxa)
              <select id="campo-bairro" className="campo" value={f.zoneId} onChange={set('zoneId')}>
                <option value="">Escolher bairro / local…</option>
                {c.zones.map((z) => <option key={z.id} value={z.id}>{z.name.replace(' (exemplo)', '')} — {z.city} ({z.fee ? brl(z.fee) : 'sem taxa'})</option>)}
              </select>
              <Erro id="erro-bairro" msg={erros.bairro} />
            </label>
            {zona && (
              <p className="rounded-2xl bg-macio p-4"><span className="font-bold">Taxa de entrega: </span>{gratis ? 'Grátis' : zona.fee ? brl(zona.fee) : 'sem taxa'} <span className="text-sm text-suave">({zona.name.replace(' (exemplo)', '')})</span>
                {gratis ? <span className="mt-1 block text-sm font-bold text-verde">🎉 Frete grátis! Seu pedido passou de R$ 80.</span> : <span className="mt-1 block text-sm text-suave">Faltam {brl(faltaParaFreteGratis(linhas) / 100)} em itens para o frete grátis.</span>}
              </p>
            )}
            {campo('endereco', 'Rua / Avenida', <input id="campo-endereco" className="campo" value={f.address} onChange={set('address')} autoComplete="street-address" placeholder="Ex.: Rua Principal" />)}
            <div className="grid gap-4 sm:grid-cols-2">
              {campo('numero', 'Número', <input id="campo-numero" className="campo" inputMode="numeric" value={f.numero} onChange={set('numero')} placeholder="123" />)}
              {campo('ref', 'Ponto de referência / complemento (opcional)', <input id="campo-ref" className="campo" value={f.ref} onChange={set('ref')} placeholder="Perto de…" />)}
            </div>
          </>
        )}

        <div>
          <span className="mb-1.5 block font-bold">Forma de pagamento</span>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Forma de pagamento">
            {PAGAMENTOS.map((p) => {
              const ativo = f.paymentMethod === p.id
              return (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={ativo}
                  onClick={() => setF((s) => ({ ...s, paymentMethod: p.id }))}
                  className={`flex min-h-[64px] items-center gap-3 rounded-2xl border p-2.5 text-left transition ${ativo ? 'border-laranja bg-laranja/10 ring-1 ring-laranja' : 'border-linha bg-card hover:border-laranja/60'}`}
                >
                  <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${ativo ? 'bg-laranja text-white' : 'bg-creme text-tinta'}`}>
                    <p.Icone size={22} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-extrabold text-tinta">{p.label}</span>
                    <span className="block text-xs text-suave">{p.desc}</span>
                  </span>
                  {/* marca de escolhido: não depende só da cor */}
                  <span className={`h-5 w-5 shrink-0 rounded-[50%] border-2 ${ativo ? 'border-[6px] border-laranja bg-white' : 'border-linha'}`} aria-hidden="true" />
                </button>
              )
            })}
          </div>
        </div>

        {f.paymentMethod === 'dinheiro' && (
          <div>
            {campo(
              'troco',
              'Precisa de troco para quanto? (opcional)',
              <input
                id="campo-troco"
                className="campo"
                inputMode="decimal"
                value={f.changeFor}
                onChange={set('changeFor')}
                placeholder="Ex.: 50,00 ou deixe vazio se não precisar"
              />,
            )}
          </div>
        )}

        {campo('obs', 'Observações (opcional)', <textarea id="campo-obs" className="campo" rows={2} value={f.notes} onChange={set('notes')} placeholder="Ex.: sem cebola, portão azul..." />)}

        {!session && (
          <div className="rounded-2xl border border-linha bg-card p-3.5">
            <label className="flex items-center gap-3 text-sm font-bold">
              <input type="checkbox" className="h-5 w-5 accent-laranja" checked={salvarCadastro} onChange={(e) => setSalvarCadastro(e.target.checked)} />
              <span>Salvar meus dados para próximos pedidos (opcional)</span>
            </label>
            {salvarCadastro && (
              <div className="mt-2">
                <label htmlFor="campo-pin" className="block text-sm font-bold">Crie um PIN (6 números)
                  <input id="campo-pin" type="password" inputMode="numeric" maxLength={6} className="campo" value={novoPin} onChange={(e) => setNovoPin(e.target.value.replace(/\D/g, ''))} placeholder="Evite sequências como 123456" />
                </label>
                <Erro id="erro-pin" msg={erros.pin} />
              </div>
            )}
          </div>
        )}
        <input type="text" name="website" value={f.website} onChange={set('website')} tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />

        {c.settings.descontos_ativo === 'on' && store && <CampoCupom storeId={store.id} itens={t.items} cupom={cupom} onMudar={setCupom} />}

        <dl className="space-y-1 rounded-2xl bg-macio p-4">
          <div className="flex justify-between"><dt>Itens</dt><dd>{brl(t.items)}</dd></div>
          {desconto > 0 && <div className="flex justify-between font-bold text-verde"><dt>Desconto ({cupom?.codigo})</dt><dd>− {brl(desconto)}</dd></div>}
          <div className="flex justify-between"><dt>Taxa de entrega</dt><dd>{f.modo === 'retirada' ? 'Sem taxa' : t.fee ? brl(t.fee) : 'Grátis'}</dd></div>
          <div className="flex justify-between"><dt>Pagamento</dt><dd className="font-bold">{pagResumo}</dd></div>
          <div className="flex justify-between text-lg font-extrabold"><dt>Total</dt><dd>{brl(total)}</dd></div>
        </dl>

        {!minimoOk && <p role="alert" className="font-bold" style={{ color: '#B3261E' }}>Pedido mínimo de R$ 20 — faltam {brl(faltaMinimo / 100)}.</p>}
        {!aberta && (
          <p role="status" className="rounded-2xl border border-linha bg-card p-4 font-bold">
            A loja está fechada agora e abre às {horaCurta(c.settings.opens_at)}. Seus itens continuam na sacola.
          </p>
        )}
        {envio.erro && (
          <div role="alert" className="mt-3 rounded-2xl bg-[#F8D7DA] p-4">
            <p className="font-bold text-[#58151C]">Não foi possível enviar: {envio.erro}.</p>
            <a className="btn-verde mt-3" target="_blank" rel="noreferrer" href={waLink(c.settings.whatsapp ?? '5524992777262', `Olá! Quero fazer um pedido. Itens: ${linhas.map((l) => `${l.qty}x ${comEscolhas(l)}`).join(', ')}. Pagamento: ${pagResumo}.${desconto > 0 ? ` Cupom: ${cupom?.codigo}.` : ''} Total: ${brl(total)}.`)}>Pedir pelo WhatsApp</a>
          </div>
        )}
        <button type="submit" className="btn relative z-10 w-full" disabled={!aberta || envio.status === 'enviando'} onClick={(e) => enviar(e as unknown as FormEvent)}>{!aberta ? 'Loja fechada' : envio.status === 'enviando' ? 'Enviando…' : 'Enviar pedido'}</button>
      </form>
    </main>
  )
}

export const Carrinho = () => <ComCatalogo>{(c) => <Pedido c={c} />}</ComCatalogo>
