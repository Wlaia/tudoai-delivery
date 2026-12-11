import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ComCatalogo, Vazio } from '@/components/Estados'
import { guardarPedido } from '@/lib/meusPedidos'
import { buscarCep, formatarEndereco, maskCep, zonaDoEndereco } from '@/lib/cep'
import { createBooking, friendlyError, loadAvailability } from '@/lib/api'
import { comEscolhas, brl, isFutureDate, isValidWhatsapp, tomorrowISO } from '@/lib/format'
import { cartTotals, sinalBuffet, itemNeeds, unavailableItems } from '@/lib/pricing'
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
    setCepMsg('')
    if (v.replace(/\D/g, '').length !== 8) return
    setCepMsg('Buscando endereço…')
    try {
      const end = await buscarCep(v)
      if (!end) return setCepMsg('CEP não encontrado. Preencha o endereço manualmente.')
      const z = zonaDoEndereco(c.zones, end)
      setF((s) => ({ ...s, address: formatarEndereco(end), zoneId: z?.id ?? s.zoneId }))
      setErros((er) => ({ ...er, address: '', zoneId: z ? '' : er.zoneId }))
      setCepMsg(z ? 'Endereço e bairro preenchidos. Informe o número.' : 'Endereço preenchido. Escolha a região e informe o número.')
      document.getElementById('campo-numero')?.focus()
    } catch { setCepMsg('Não consegui buscar o CEP agora. Preencha o endereço manualmente.') }
  }

  const zona = c.zones.find((z) => z.id === f.zoneId)
  const pct = Number(c.settings.deposit_percent ?? 30)
  // preço e escolhas são conferidos contra o catálogo de agora, não contra o que ficou salvo
  const linhas = lines.map((l) => {
    if (l.kind === 'package') return { ...l, erro: null as string | null }
    const item = c.items.find((i) => i.id === l.id)
    if (!item) return { ...l, erro: 'Este item não está mais disponível.' }
    const sel = l.sel ?? {}
    return { ...l, price: precoUnitario(item, sel) ?? l.price, details: descreverSelecao(item, sel), erro: validarSelecao(item, sel, l.qty) }
  })
  const podeQty = (l: (typeof linhas)[number], qty: number) => {
    const item = c.items.find((i) => i.id === l.id)
    return qty >= 1 && qty <= 50 && (l.kind === 'package' || !item || !!l.erro || !validarSelecao(item, l.sel ?? {}, qty))
  }
  const fixo = sinalBuffet(linhas, c, pct)
  const t = cartTotals(linhas, f.modo === 'retirada' ? 0 : zona?.fee ?? 0, pct, fixo)
  // festa para amanhã (ou sinal de 100%): paga tudo de uma vez, como o banco grava
  const integral = (fixo === null ? pct >= 100 : t.deposit >= t.total) || (isFutureDate(f.date) && f.date <= tomorrowISO())
  const faltam = useMemo(() => disp ? unavailableItems(itemNeeds(lines, c.packages), disp) : [], [disp, lines, c.packages])
  const nomeItem = (id: string) => c.items.find((i) => i.id === id)?.name ?? 'Item'
  const linhaIndisp = (l: (typeof lines)[number]) => {
    const ids = l.kind === 'item' ? [l.id] : (c.packages.find((p) => p.id === l.id)?.items.map((i) => i.item_id) ?? [])
    return ids.filter((id) => faltam.includes(id)).map(nomeItem)
  }

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    const er: Record<string, string> = {}
    if (f.name.trim().length < 2) er.name = 'Informe seu nome.'
    if (!isValidWhatsapp(f.whatsapp)) er.whatsapp = 'Informe um WhatsApp válido com DDD. Ex.: (24) 99999-9999.'
    if (!f.date) er.date = f.modo === 'retirada' ? 'Escolha a data da retirada.' : 'Escolha a data da entrega.'
    else if (!isFutureDate(f.date)) er.date = 'Escolha uma data a partir de amanhã.'
    if (!f.time) er.time = 'Informe o horário.'
  if (f.modo === 'entrega') {
        if (f.address.trim().length < 3) er.address = 'Informe o endereço (ou digite o CEP).'
        if (!f.numero.trim()) er.numero = 'Informe o número (ou "s/n").'
        if (!f.zoneId) er.zoneId = 'Informe o CEP (ou escolha a região) para calcular a taxa de entrega.'
  }
    if (faltam.length) er.date = 'Há itens indisponíveis nessa data. Escolha outra data ou remova-os.'
    if (linhas.some((l) => l.erro)) er.itens = 'Há itens para ajustar no seu pedido.'
    setErros(er)
    if (Object.keys(er).length) { document.getElementById(Object.keys(er)[0] === 'zoneId' ? 'campo-cep' : `campo-${Object.keys(er)[0]}`)?.focus(); return }
    setEnvio({ status: 'enviando' })
    try {
      const token = await createBooking({ name: f.name.trim(), whatsapp: f.whatsapp, date: f.date, time: f.time, address: f.modo === 'retirada' ? 'Retirada no local' : [f.address.trim(), `nº ${f.numero.trim()}`, f.ref.trim() && `Ref.: ${f.ref.trim()}`].filter(Boolean).join(' — '),
        zoneId: f.modo === 'retirada' ? null : f.zoneId, guests: f.guests ? Number(f.guests) : null, notes: f.notes, lines: linhas, honeypot: f.website,
        demoFee: f.modo === 'retirada' ? 0 : zona?.fee ?? 0, demoDepositPercent: pct, demoDeposit: fixo === null ? undefined : t.deposit })
      guardarPedido(token, f.date)
      clear()
      nav(`/pedido/${token}`, { state: { novo: true } })
    } catch (err) { setEnvio({ status: 'idle', erro: friendlyError(err) }) }
  }

  if (!lines.length)
    return <main className="mx-auto max-w-md px-5 py-16"><Vazio>Seu pedido está vazio. <Link to="/catalogo" className="font-bold text-laranja underline">Ver o catálogo</Link></Vazio></main>

  const campo = (k: keyof typeof f, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label htmlFor={`campo-${k}`} className="block font-bold">{label}</label>
      <input id={`campo-${k}`} className="campo" value={f[k]} onChange={set(k)} aria-invalid={!!erros[k]}
        aria-describedby={erros[k] ? `erro-${k}` : undefined} {...props} />
      <Erro id={`erro-${k}`} msg={erros[k]} />
    </div>
  )

  return (
    <main className="mx-auto max-w-3xl px-5 py-8">
      <h1 className="text-3xl font-extrabold">Meu pedido</h1>
      <Erro id="erro-itens" msg={erros.itens} />
      <ul id="campo-itens" tabIndex={-1} className="mt-4 space-y-3">
        {linhas.map((l) => {
          const x = linhaIndisp(l)
          return (
            <li key={l.key} className="rounded-festa bg-white p-4">
              <div className="flex items-start justify-between gap-3">
                <div><p className="font-bold">{l.name}</p>{l.details && <p className="text-sm text-tinta/70">{l.details}</p>}<p className="text-laranja font-bold">{brl(l.price * l.qty)}</p></div>
                <button className="min-h-[44px] px-2 font-bold underline" onClick={() => remove(l.key)} aria-label={`Remover ${l.name}`}>Remover</button>
              </div>
              {l.erro && <p role="alert" className="mt-2 font-bold" style={{ color: '#B3261E' }}>{l.erro} Remova o item e adicione de novo. <Link className="underline" to={`/item/${l.id}`}>Escolher de novo</Link></p>}
              {!l.sel?.people && <div className="mt-2 flex items-center gap-2" role="group" aria-label={`Quantidade de ${l.name}`}>
                <button className="h-11 w-11 rounded-full border-2 border-tinta/20 text-xl font-bold" aria-label="Diminuir" disabled={!podeQty(l, l.qty - 1)} onClick={() => setQty(l.key, l.qty - 1)}>−</button>
                <span className="w-8 text-center font-bold" aria-live="polite">{l.qty}</span>
                <button className="h-11 w-11 rounded-full border-2 border-tinta/20 text-xl font-bold" aria-label="Aumentar" disabled={!podeQty(l, l.qty + 1)} onClick={() => setQty(l.key, l.qty + 1)}>+</button>
              </div>}
              {x.length > 0 && <p role="alert" className="mt-2 font-bold" style={{ color: '#B3261E' }}>Indisponível nessa data: {x.join(', ')}</p>}
            </li>
          )
        })}
      </ul>

      <form onSubmit={enviar} noValidate className="mt-8 space-y-4">
        <h2 className="text-2xl font-extrabold">Dados do pedido</h2>
        {campo('name', 'Seu nome', { autoComplete: 'name' })}
        {campo('whatsapp', 'WhatsApp', { type: 'tel', inputMode: 'tel', autoComplete: 'tel', placeholder: '(24) 99999-9999' })}
        <div className="grid gap-4 sm:grid-cols-2">
                <div>
        <span className="mb-1 block text-sm font-medium">Como quer receber?</span>
        <div className="flex gap-2" role="group" aria-label="Modo de recebimento">
          <button type="button" aria-pressed={f.modo === 'entrega'} onClick={() => setF({ ...f, modo: 'entrega' })} className={f.modo === 'entrega' ? 'rounded bg-neutral-900 px-4 py-2 text-sm font-medium text-white' : 'rounded border px-4 py-2 text-sm'}>Entrega</button>
          <button type="button" aria-pressed={f.modo === 'retirada'} onClick={() => setF({ ...f, modo: 'retirada' })} className={f.modo === 'retirada' ? 'rounded bg-neutral-900 px-4 py-2 text-sm font-medium text-white' : 'rounded border px-4 py-2 text-sm'}>Retirada no local</button>
        </div>
        {f.modo === 'retirada' && <p className="mt-1 text-xs text-neutral-500">Sem taxa de entrega. Você retira no local, na data e no horário escolhidos.</p>}
      </div>
      {campo('date', f.modo === 'retirada' ? 'Data da retirada' : 'Data da entrega', { type: 'date', min: tomorrowISO() })}
          {campo('time', f.modo === 'retirada' ? 'Horário da retirada' : 'Horário da entrega', { type: 'time' })}
        </div>
        {isFutureDate(f.date) && !erros.date && (
          <p role="status" className="text-sm font-bold">{disp === null ? 'Conferindo disponibilidade…' : faltam.length ? 'Alguns itens não estão livres nessa data.' : 'Tudo livre nessa data! 🎉'}</p>
        )}
      {f.modo === 'entrega' && (<>
        <div>
          <label htmlFor="campo-cep" className="block font-bold">CEP (preenche o endereço sozinho)</label>
          <input id="campo-cep" className="campo" value={f.cep} onChange={aoDigitarCep} inputMode="numeric" autoComplete="postal-code" placeholder="00000-000" maxLength={9} />
          <p role="status" className="mt-1 text-sm font-bold">{cepMsg}</p>
        </div>
        <div aria-live="polite">
          {zona ? (
            <p className="rounded-festa bg-amarelo/30 p-4"><span className="font-bold">Taxa de entrega: </span>{zona.fee ? brl(zona.fee) : 'sem taxa'} <span className="text-sm text-tinta/70">({zona.name.replace(' (exemplo)', '')})</span></p>
          ) : f.cep.replace(/\D/g, '').length === 8 && !cepMsg.startsWith('Buscando') ? (
            <div>
              <label htmlFor="campo-zoneId" className="block font-bold">Não achamos o bairro sozinhos. Escolha a região mais próxima (define a taxa de entrega)</label>
              <select id="campo-zoneId" className="campo" value={f.zoneId} onChange={set('zoneId')} aria-invalid={!!erros.zoneId} aria-describedby={erros.zoneId ? 'erro-zoneId' : undefined}>
                <option value="">Escolha…</option>
                {c.zones.map((z) => <option key={z.id} value={z.id}>{z.city} — {z.name.replace(' (exemplo)', '')} ({z.fee ? brl(z.fee) : 'sem taxa'})</option>)}
              </select>
            </div>
          ) : <p className="text-sm text-tinta/70">Digite o CEP para calcular a taxa de entrega.</p>}
          <Erro id="erro-zoneId" msg={erros.zoneId} />
        </div>
        {campo('address', 'Endereço de entrega (rua, bairro e cidade)', { autoComplete: 'street-address' })}
        <div className="grid gap-4 sm:grid-cols-[10rem_1fr]">
          {campo('numero', 'Número', { inputMode: 'text', autoComplete: 'off', placeholder: 'Ex.: 28 ou s/n' })}
          {campo('ref', 'Ponto de referência / complemento (opcional)', { autoComplete: 'off', placeholder: 'Ex.: casa azul, em frente à padaria' })}
        </div>
      </>)}
        {campo('guests', 'Número de pessoas (opcional)', { type: 'number', inputMode: 'numeric', min: 1 })}
        <div>
          <label htmlFor="campo-notes" className="block font-bold">Observações (opcional)</label>
          <textarea id="campo-notes" className="campo" rows={3} maxLength={1000} value={f.notes} onChange={set('notes')} />
        </div>
        {/* isca anti-robô: pessoas não veem nem preenchem */}
        <div aria-hidden className="absolute -left-[9999px]"><label>Site<input tabIndex={-1} autoComplete="off" value={f.website} onChange={set('website')} /></label></div>

        <dl className="space-y-1 rounded-festa bg-amarelo/30 p-5">
          <div className="flex justify-between"><dt>Itens</dt><dd>{brl(t.items)}</dd></div>
          <div className="flex justify-between"><dt>Taxa de entrega</dt><dd>{brl(t.fee)}</dd></div>
          <div className="flex justify-between text-xl font-extrabold"><dt>Total estimado</dt><dd>{brl(t.total)}</dd></div>
          <div className="flex justify-between text-sm"><dt>{integral ? 'Pagamento total após a aceitação' : fixo === null ? `Sinal (${pct}%) após a aceitação` : 'Sinal após a aceitação'}</dt><dd>{brl(integral ? t.total : t.deposit)}</dd></div>
        </dl>
        <p className="text-sm text-tinta/70">Isto é um pedido: a entrega só é confirmada depois que aceitarmos e {integral ? 'o valor total' : 'o sinal'} for pago.</p>

        {envio.erro && (
          <div role="alert" className="font-bold" style={{ color: '#B3261E' }}>
            <p>{envio.erro}</p>
            <a className="inline-flex min-h-[44px] items-center underline" target="_blank" rel="noreferrer"
              href={`https://wa.me/${c.settings.whatsapp ?? '5524999999999'}?text=${encodeURIComponent(`Olá! Tentei fazer o pedido pelo site e não consegui. Data: ${f.date.split('-').reverse().join('/')}. Itens: ${linhas.map((l) => `${l.qty}x ${comEscolhas(l)}`).join(', ')}.`)}`}>
              Pedir pelo WhatsApp
            </a>
          </div>
        )}
        <button className="btn w-full disabled:opacity-60" disabled={envio.status === 'enviando'}>
          {envio.status === 'enviando' ? 'Enviando…' : 'Enviar pedido'}
        </button>
      </form>
    </main>
  )
}
export const Carrinho = () => <ComCatalogo>{(c) => <Pedido c={c} />}</ComCatalogo>
