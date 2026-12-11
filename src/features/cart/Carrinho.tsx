import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ComCatalogo, Vazio } from '@/components/Estados'
import { guardarPedido } from '@/lib/meusPedidos'
import { buscarCep, formatarEndereco, maskCep, zonaDoEndereco } from '@/lib/cep'
import { createBooking, friendlyError, loadAvailability } from '@/lib/api'
import { comEscolhas, brl, isFutureDate, isValidWhatsapp, tomorrowISO, waLink } from '@/lib/format'
import { cartTotals, sinalBuffet, itemNeeds, unavailableItems, temFreteGratis, faltaParaFreteGratis, atingiuPedidoMinimo, faltaParaPedidoMinimo } from '@/lib/pricing'
import { descreverSelecao, precoUnitario, validarSelecao } from '@/lib/opcoes'
import type { Catalog } from '@/types'
import { useCart } from './CartContext'

function Erro({ id, msg }: { id: string; msg?: string }) {
  return msg ? <p id={id} role="alert" className="mt-1 text-sm font-bold text-coral" style={{ color: '#B3261E' }}>{msg}</p> : null
}

function Pedido({ c }: { c: Catalog }) {
  const { lines, setQty, remove, clear } = useCart()
  const nav = useNavigate()
  const [f, setF] = useState({ name: '', whatsapp: '', date: '', time: '14:00', modo: 'entrega' as 'entrega' | 'retirada', address: '', zoneId: '', guests: String(lines.find((l) => l.sel?.people)?.sel?.people ?? ''), notes: '', website: '', cep: '', numero: '', ref: '' })
  const [cepMsg, setCepMsg] = useState('')
  const [erros, setErros] = useState<Record<string, string>>({})
  const [envio, setEnvio] = useState<{ status: 'idle' | 'enviando'; erro?: string }>({ status: 'idle' })
  const [disp, setDisp] = useState<Record<string, number> | null>(null)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }))
  useEffect(() => {
    setDisp(null)
    if (!isFutureDate(f.date)) return
    let vivo = true
    loadAvailability(f.date, c).then((d) => vivo && setDisp(d), () => vivo && setDisp(null))
    return () => { vivo = false }
  }, [f.date, c])
  const aoDigitarCep = async (e: { target: { value: string } }) => {
    const v = maskCep(e.target.value)
    setF((s) => ({ ...s, cep: v }))
    if (v.length < 9) return
    const r = await buscarCep(v)
    if (!r) { setCepMsg('CEP não encontrado. Preencha o endereço manualmente e escolha o bairro.'); return }
    const zona = zonaDoEndereco(c.zones, r)
    setF((s) => ({ ...s, address: formatarEndereco(r), zoneId: zona?.id ?? s.zoneId }))
    setCepMsg(zona ? `Encontramos ${zona.name.replace(' (exemplo)', '')}.` : 'Encontramos o endereço, mas não o bairro: escolha o bairro abaixo.')
    document.getElementById('campo-numero')?.focus()
  }
  const zona = c.zones.find((z) => z.id === f.zoneId)
  const pct = Number(c.settings.deposit_percent ?? 30)
  const linhas = useMemo(() => lines.map((l) => {
  if (l.kind === "package") return { ...l, erro: null as string | null }
  const item = c.items.find((i) => i.id === l.id)
  if (item === undefined) return { ...l, erro: "Este item não está mais disponível." }
  const sel = l.sel ?? {}
  return { ...l, price: precoUnitario(item, sel) ?? l.price, details: descreverSelecao(item, sel), erro: validarSelecao(item, sel, l.qty) }
  }), [lines, c])
  const gratis = f.modo === 'entrega' && temFreteGratis(linhas)
  const taxa = f.modo === 'retirada' ? 0 : gratis ? 0 : zona?.fee ?? 0
  const minimoOk = atingiuPedidoMinimo(linhas)
  const faltaMinimo = faltaParaPedidoMinimo(linhas)
const podeQty = (l: (typeof linhas)[number], qty: number) => { const item = c.items.find((i) => i.id === l.id); return qty >= 1 && qty <= 50 && (l.kind === 'package' || item === undefined || l.erro === null || validarSelecao(item, l.sel ?? {}, qty) === null) }
  const fixo = sinalBuffet(linhas, c, pct)
  const t = cartTotals(linhas, taxa, pct, fixo)
  const integral = (fixo === null ? pct >= 100 : t.deposit >= t.total) || (isFutureDate(f.date) && f.date <= tomorrowISO())
  const faltam = useMemo(() => (disp ? unavailableItems(itemNeeds(lines, c.packages), disp) : []), [disp, lines, c.packages])
  const nomeItem = (id: string) => c.items.find((i) => i.id === id)?.name ?? 'item'
  const linhaIndisp = (l: (typeof linhas)[number]) => Object.keys(itemNeeds([l], c.packages)).some((id) => faltam.includes(id))
  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    const er: Record<string, string> = {}
    if (f.name.trim().length < 2) er.nome = 'Informe seu nome.'
    if (!isValidWhatsapp(f.whatsapp)) er.whatsapp = 'Informe um WhatsApp válido com DDD.'
    if (!isFutureDate(f.date)) er.data = 'Escolha uma data a partir de amanhã.'
    if (!f.time) er.hora = 'Escolha o horário.'
    if (f.modo === 'entrega') {
      if (f.address.trim().length < 3) er.endereco = 'Informe o endereço de entrega.'
      if (!f.numero.trim()) er.numero = 'Informe o número.'
      if (!f.zoneId) er.bairro = 'Escolha o bairro.'
    }
    if (!minimoOk) er.itens = 'O pedido mínimo é de R$ 20. Adicione mais itens ao pedido.'
    if (faltam.length) er.itens = 'Alguns itens não estão mais disponíveis para essa data.'
    const ruim = linhas.find((l) => l.erro)
    if (ruim) er.itens = 'Há um item com uma escolha incompleta. Ajuste as opções dele no catálogo.'
    setErros(er)
    if (Object.keys(er).length) { document.getElementById(`campo-${Object.keys(er)[0]}`)?.focus(); return }
    setEnvio({ status: 'enviando' })
    try {
      const token = await createBooking({
        name: f.name.trim(), whatsapp: f.whatsapp, date: f.date, time: f.time, address: f.modo === "retirada" ? "Retirada no local" : [f.address.trim(), "nº " + f.numero.trim(), f.ref ? ("Ref.: " + f.ref.trim()) : ""].filter(Boolean).join(" - "), zoneId: f.modo === 'entrega' ? f.zoneId : null, guests: Number(f.guests) || null, notes: f.notes.trim(), lines, honeypot: f.website,
        demoFee: taxa, demoDepositPercent: pct, demoDeposit: fixo ?? undefined,
      })
      guardarPedido(token, f.date)
      clear()
      nav(`/pedido/${token}`, { state: { novo: true } })
    } catch (err) { setEnvio({ status: 'idle', erro: friendlyError(err) }) }
  }
  if (!lines.length) return (
    <main className="mx-auto max-w-md px-5 py-16">
      <Vazio>Seu pedido está vazio. <Link to="/catalogo" className="font-bold text-laranja underline">Ver o catálogo</Link></Vazio>
    </main>
  )
  const campo = (id: string, label: string, input: React.ReactNode, extra?: React.ReactNode) => (
    <label htmlFor={'campo-' + id} className="block font-bold">{label}
      {input}
      {extra}
      <Erro id={`erro-${id}`} msg={erros[id]} />
    </label>
  )
  return (
    <main className="mx-auto max-w-3xl px-5 py-8">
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
              <button type="button" className="text-sm font-bold text-coral" onClick={() => remove(l.key)} aria-label={'Remover ' + l.name}>Remover</button>
            </div>
            {l.erro && <p role="alert" className="mt-1 text-sm font-bold text-coral">{l.erro} Remova o item e adicione de novo. <Link className='underline' to={'/item/' + l.id}>Escolher de novo</Link></p>}
            <div className="mt-2 flex items-center gap-2">
              <button type="button" aria-label="Diminuir" disabled={!podeQty(l, l.qty - 1)} onClick={() => setQty(l.key, l.qty - 1)} className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-linha bg-card text-xl font-bold disabled:opacity-40">−</button>
              <span aria-live="polite" className="w-10 text-center font-bold">{l.qty}</span>
              <button type="button" aria-label="Aumentar" disabled={!podeQty(l, l.qty + 1)} onClick={() => setQty(l.key, l.qty + 1)} className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-linha bg-card text-xl font-bold disabled:opacity-40">+</button>
              <span className="ml-auto font-bold">{brl(l.price * l.qty)}</span>
            </div>
            {linhaIndisp(l) && <p role="alert" className="mt-1 text-sm font-bold text-coral">Indisponível nessa data.</p>}
          </li>
        ))}
      </ul>
      <form onSubmit={enviar} className="mt-8 space-y-4" noValidate>
        <h2 className="text-2xl font-extrabold">Dados do pedido</h2>
        {campo('nome', 'Seu nome', <input id="campo-nome" className="campo" value={f.name} onChange={set('name')} autoComplete="name" placeholder="Seu nome" />)}
        {campo('whatsapp', 'WhatsApp', <input id="campo-whatsapp" className="campo" type="tel" value={f.whatsapp} onChange={set('whatsapp')} autoComplete="tel" placeholder="(24) 99999-9999" />)}
        <div>
          <span className="mb-1 block text-sm font-medium">Como quer receber?</span>
          <div className="segmento" role="group" aria-label="Modo de recebimento">
            <button type="button" aria-pressed={f.modo === 'entrega'} onClick={() => setF((s) => ({ ...s, modo: 'entrega' }))}>Entrega</button>
            <button type="button" aria-pressed={f.modo === 'retirada'} onClick={() => setF((s) => ({ ...s, modo: 'retirada' }))}>Retirada no local</button>
          </div>
          {f.modo === 'retirada' && <p className="mt-1 text-sm text-suave">Retirada no endereço da loja, sem taxa. Combinamos o horário no WhatsApp.</p>}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {campo('data', 'Data da entrega', <input id="campo-data" className="campo" type="date" value={f.date} onChange={set('date')} />)}
          {campo('hora', 'Horário da entrega', <input id="campo-hora" className="campo" type="time" value={f.time} onChange={set('time')} />)}
        </div>
        {disp && f.date && <p className="text-sm text-suave">{faltam.length ? `Não disponíveis nessa data: ${faltam.map(nomeItem).join(', ')}.` : 'Tudo disponível para essa data.'}</p>}
        {f.modo === 'entrega' && (
          <>
            {campo('cep', 'CEP (preenche o endereço sozinho)', <input id="campo-cep" className="campo" inputMode="numeric" value={f.cep} onChange={aoDigitarCep} placeholder="00000-000" />, <p className="mt-1 text-sm font-normal text-suave" role="status">{cepMsg}</p>)}
            {zona && (
              <p className="rounded-festa bg-macio p-4"><span className="font-bold">Taxa de entrega: </span>{gratis ? 'Grátis' : zona.fee ? brl(zona.fee) : 'sem taxa'} <span className="text-sm text-suave">({zona.name.replace(' (exemplo)', '')})</span>
                {gratis ? <span className="mt-1 block text-sm font-bold text-verde">🎉 Frete grátis! Seu pedido passou de R$ 80.</span> : <span className="mt-1 block text-sm text-suave">Faltam {brl(faltaParaFreteGratis(linhas) / 100)} em itens para o frete grátis.</span>}
              </p>
            )}
            {!zona && (
              <label className="block font-bold">Não achamos o bairro sozinhos. Escolha a região mais próxima (define a taxa de entrega)
                <select id="campo-bairro" className="campo" value={f.zoneId} onChange={set('zoneId')}>
                  <option value="">Escolher bairro…</option>
                  {c.zones.map((z) => <option key={z.id} value={z.id}>{z.city} — {z.name.replace(' (exemplo)', '')} ({z.fee ? brl(z.fee) : 'sem taxa'})</option>)}
                </select>
                <Erro id="erro-bairro" msg={erros.bairro} />
              </label>
            )}
            <div>
              <p className="mb-1 text-sm font-medium">Taxas por bairro</p>
              <ul className="divide-y divide-linha overflow-hidden rounded-festa border border-linha bg-card">
                {c.zones.map((z) => (
                  <li key={z.id} className={`flex items-center justify-between gap-3 px-4 py-2 text-sm ${z.id === f.zoneId ? 'bg-macio font-bold' : ''}`}>
                    <span>{z.name.replace(' (exemplo)', '')} · {z.city}</span>
                    <span>{z.fee ? brl(z.fee) : 'sem taxa'}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-1 text-sm text-suave">Frete grátis em pedidos a partir de R$ 80.</p>
            </div>
            {campo('endereco', 'Endereço de entrega (rua, bairro e cidade)', <input id="campo-endereco" className="campo" value={f.address} onChange={set('address')} autoComplete="street-address" placeholder="Rua, bairro e cidade" />)}
            <div className="grid gap-4 sm:grid-cols-2">
              {campo('numero', 'Número', <input id="campo-numero" className="campo" inputMode="numeric" value={f.numero} onChange={set('numero')} placeholder="123" />)}
              {campo('ref', 'Ponto de referência / complemento (opcional)', <input id="campo-ref" className="campo" value={f.ref} onChange={set('ref')} placeholder="Perto de…" />)}
            </div>
          </>
        )}
        {campo('pessoas', 'Número de pessoas (opcional)', <input id="campo-pessoas" className="campo" type="number" min="1" value={f.guests} onChange={set('guests')} placeholder="Ex.: 20" />)}
        {campo('obs', 'Observações (opcional)', <textarea id="campo-obs" className="campo" rows={3} value={f.notes} onChange={set('notes')} placeholder="Alguma observação sobre o pedido?" />)}
        <input type="text" name="website" value={f.website} onChange={set('website')} tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
        <dl className="space-y-1 rounded-festa bg-macio p-4">
          <div className="flex justify-between"><dt>Itens</dt><dd>{brl(t.items)}</dd></div>
          <div className="flex justify-between"><dt>Taxa de entrega</dt><dd>{f.modo === 'retirada' ? 'Sem taxa' : t.fee ? brl(t.fee) : 'Grátis'}</dd></div>
          <div className="flex justify-between text-lg font-bold"><dt>Total estimado</dt><dd>{brl(t.total)}</dd></div>
          {fixo === null ? (
            <div className="flex justify-between"><dt>{integral ? 'Pagamento total após a aceitação' : `Sinal (${pct}%) após a aceitação`}</dt><dd>{brl(t.deposit)}</dd></div>
          ) : (
            <div className="flex justify-between"><dt>Sinal após a aceitação</dt><dd>{brl(t.deposit)}</dd></div>
          )}
        </dl>
        {!minimoOk && <p role="alert" className="font-bold" style={{ color: '#B3261E' }}>Pedido mínimo de R$ 20 — faltam {brl(faltaMinimo / 100)}.</p>}
        <p className="text-sm text-suave">Isto é um pedido: a entrega só é confirmada depois que aceitarmos e {integral ? 'o valor total' : 'o sinal'} for pago.</p>
        {envio.erro && (
          <div role="alert" className="mt-3 rounded-festa bg-[#F8D7DA] p-4">
            <p className="font-bold text-[#58151C]">Não foi possível enviar: {envio.erro}.</p>
            <a className="btn-verde mt-3" target="_blank" rel="noreferrer" href={waLink(c.settings.whatsapp ?? '5524999999999', `Olá! Quero fazer um pedido. Data: ${f.date || 'a combinar'}. Itens: ${linhas.map((l) => `${l.qty}x ${comEscolhas(l)}`).join(', ')}. Total: ${brl(t.total)}.`)}>Pedir pelo WhatsApp</a>
          </div>
        )}
        <button type="submit" className="btn w-full" disabled={envio.status === 'enviando'}>{envio.status === 'enviando' ? 'Enviando…' : 'Enviar pedido'}</button>
        <a className="btn-verde" target="_blank" rel="noreferrer" href={waLink(c.settings.whatsapp ?? '5524999999999', `Olá! Quero fazer um pedido na TudoAi Delivery. Data: ${f.date || 'a combinar'}. Itens: ${linhas.map((l) => `${l.qty}x ${comEscolhas(l)}`).join(', ')}. Total estimado: ${brl(t.total)}.`)}>Enviar pedido pelo WhatsApp</a>
      </form>
    </main>
  )
}

export const Carrinho = () => <ComCatalogo>{(c) => <Pedido c={c} />}</ComCatalogo>
