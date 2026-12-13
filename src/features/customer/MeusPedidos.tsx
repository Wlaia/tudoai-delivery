import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useCatalogState } from '@/features/catalog/CatalogContext'
import { useStore } from '@/features/store/StoreContext'
import { friendlyCustomerError } from '@/lib/customerApi'
import { brl, dateBR, formatPagamento, onlyDigits } from '@/lib/format'
import { listarPedidos } from '@/lib/meusPedidos'
import { problemaPin } from '@/lib/pin'
import { useCustomer } from './CustomerContext'

const STATUS_LABEL: Record<string, string> = {
  pendente: 'Aguardando aceite',
  aguardando_sinal: 'Em produção',
  confirmado: 'Saiu p/ entrega',
  realizado: 'Entregue',
  recusado: 'Recusado',
  cancelado: 'Cancelado',
}

export function MeusPedidos() {
  const { session, entrar, cadastrar, atualizarHistorico, sair } = useCustomer()
  const { store, href } = useStore()
  const cat = useCatalogState().state
  const [modo, setModo] = useState<'login' | 'cadastro'>('login')
  const [name, setName] = useState('')
  const [whatsapp, setWhatsapp] = useState('')
  const [pin, setPin] = useState('')
  const [zoneId, setZoneId] = useState('')
  const [address, setAddress] = useState('')
  const [numero, setNumero] = useState('')
  const [ref, setRef] = useState('')
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)

  useEffect(() => {
    if (session) void atualizarHistorico().catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store?.id])

  const locais = listarPedidos(undefined, store?.slug ?? 'tudoai')

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    setErro('')
    const pinRuim = modo === 'cadastro' ? problemaPin(pin, whatsapp) : null
    if (pinRuim) return setErro(pinRuim)
    setOcupado(true)
    try {
      if (modo === 'login') {
        await entrar(whatsapp, pin)
      } else {
        await cadastrar({ name, whatsapp, pin, zoneId: zoneId || null, address, numero, ref })
      }
      setPin('')
    } catch (err) {
      setErro(friendlyCustomerError(err))
    } finally {
      setOcupado(false)
    }
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-8 sm:px-5">
      <h1 className="text-3xl font-black uppercase tracking-tight">Meus pedidos</h1>
      <p className="mt-1 text-sm text-suave">
        {session ? `Conta conectada em ${store?.name ?? 'TudoAi Delivery'}.` : 'Entre com seu WhatsApp e PIN para ver seu histórico ou preencher seu endereço mais rápido.'}
      </p>

      {session ? (
        <div className="mt-6 space-y-6">
          <section className="rounded-2xl border border-linha bg-card p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold">{session.customer.name}</h2>
                <p className="text-sm text-suave">{onlyDigits(session.customer.whatsapp)}</p>
                {session.customer.address && (
                  <p className="mt-1 text-sm">
                    {[session.customer.address, session.customer.numero && `nº ${session.customer.numero}`, session.customer.ref].filter(Boolean).join(' · ')}
                  </p>
                )}
              </div>
              <button type="button" onClick={sair} className="btn-contorno min-h-[36px] px-4 text-xs">
                Sair
              </button>
            </div>
          </section>

          <section>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xl font-black uppercase tracking-tight">Histórico na loja</h2>
              <button type="button" onClick={() => void atualizarHistorico()} className="text-sm font-bold text-laranja hover:underline">
                ↻ Atualizar
              </button>
            </div>
            {session.orders.length === 0 ? (
              <p className="mt-3 rounded-2xl border border-linha bg-card p-6 text-center text-sm text-suave">
                Nenhum pedido encontrado nesta conta ainda. <Link to={href('/catalogo')} className="font-bold text-laranja underline">Ver cardápio</Link>
              </p>
            ) : (
              <ul className="mt-3 space-y-3">
                {session.orders.map((o) => (
                  <li key={o.token} className="rounded-2xl border border-linha bg-card p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-laranja">{dateBR(o.event_date)} às {o.event_time.slice(0, 5)}</span>
                      <span className="selo-destaque">{STATUS_LABEL[o.status] ?? o.status}</span>
                    </div>
                    <ul className="mt-2 space-y-0.5 text-sm">
                      {o.items.map((it, idx) => (
                        <li key={idx}>{it.qty}× {it.name}{it.details ? ` (${it.details})` : ''}</li>
                      ))}
                    </ul>
                    <div className="mt-2 flex items-center justify-between border-t border-linha pt-2 text-sm">
                      <span className="text-suave">{formatPagamento(o.payment_method, o.change_for)}</span>
                      <span className="font-extrabold">{brl(o.total)}</span>
                    </div>
                    <Link to={href(`/pedido/${o.token}`)} className="btn-contorno mt-3 w-full">
                      Acompanhar pedido
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          <section className="rounded-2xl border border-linha bg-card p-5">
            <div className="segmento mb-4" role="group" aria-label="Acesso do cliente">
              <button type="button" aria-pressed={modo === 'login'} onClick={() => { setModo('login'); setErro('') }}>
                Já tenho cadastro
              </button>
              <button type="button" aria-pressed={modo === 'cadastro'} onClick={() => { setModo('cadastro'); setErro('') }}>
                Criar cadastro
              </button>
            </div>

            <form onSubmit={enviar} className="space-y-3">
              {modo === 'cadastro' && (
                <label className="block text-sm font-bold">
                  Seu nome
                  <input className="campo" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: João Silva" required />
                </label>
              )}
              <label className="block text-sm font-bold">
                WhatsApp (telefone)
                <input className="campo" type="tel" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="(24) 99999-9999" required />
              </label>
              <label className="block text-sm font-bold">
                {modo === 'cadastro' ? 'Crie um PIN (6 números)' : 'Seu PIN'}
                <input className="campo" type="password" inputMode="numeric" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} placeholder="••••" required />
              </label>

              {modo === 'cadastro' && (
                <>
                  {cat.status === 'ok' && cat.catalog.zones.length > 0 && (
                    <label className="block text-sm font-bold">
                      Bairro padrão (opcional)
                      <select className="campo" value={zoneId} onChange={(e) => setZoneId(e.target.value)}>
                        <option value="">Escolher bairro…</option>
                        {cat.catalog.zones.map((z) => (
                          <option key={z.id} value={z.id}>{z.name} — {z.city}</option>
                        ))}
                      </select>
                    </label>
                  )}
                  <label className="block text-sm font-bold">
                    Rua / Avenida (opcional)
                    <input className="campo" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Ex.: Rua Principal" />
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block text-sm font-bold">
                      Número
                      <input className="campo" inputMode="numeric" value={numero} onChange={(e) => setNumero(e.target.value)} placeholder="123" />
                    </label>
                    <label className="block text-sm font-bold">
                      Complemento / Ref.
                      <input className="campo" value={ref} onChange={(e) => setRef(e.target.value)} placeholder="Casa 2" />
                    </label>
                  </div>
                </>
              )}

              {erro && <p role="alert" className="text-sm font-bold text-coral" style={{ color: '#B3261E' }}>{erro}</p>}
              <button type="submit" disabled={ocupado} className="btn w-full">
                {ocupado ? 'Aguarde…' : modo === 'login' ? 'Entrar e ver histórico' : 'Criar cadastro'}
              </button>
            </form>
          </section>

          {locais.length > 0 && (
            <section className="rounded-2xl border border-linha bg-card p-5">
              <h2 className="text-base font-extrabold">Pedidos recentes neste aparelho (sem cadastro)</h2>
              <ul className="mt-3 space-y-2">
                {locais.map((p) => (
                  <li key={p.token}>
                    <Link to={href(`/pedido/${p.token}`)} className="flex items-center justify-between rounded-xl border border-linha px-4 py-2.5 text-sm font-bold hover:border-laranja">
                      <span>Pedido de {dateBR(p.date)}</span>
                      <span className="text-laranja">Ver pedido ›</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </main>
  )
}
