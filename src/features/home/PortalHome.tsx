import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, BadgePercent, CheckCircle2, Printer, ShoppingBag, Smartphone, Store as StoreIcon } from 'lucide-react'
import { demoStore } from '@/lib/demoData'
import { waLink } from '@/lib/format'
import { supabase } from '@/lib/supabase'
import type { Store } from '@/types'

const SEGMENTO: Record<string, string> = {
  acai: 'Açaí & Sobremesas',
  hamburguer: 'Hambúrguer & Lanches',
  pizza: 'Pizzaria',
  bar: 'Bar & Petiscaria',
  deposito: 'Depósito & Bebidas',
  lanchonete: 'Lanchonete',
  geral: 'Delivery de Tudo',
}

const BENEFICIOS = [
  ['01', 'Cardápio digital no celular', 'Categorias, tamanhos, adicionais, combos e taxa de entrega automática por bairro.'],
  ['02', 'Pedidos, PDV e WhatsApp', 'Cliente pede pelo link ou você lança no PDV (balcão e WhatsApp) com acompanhamento ao vivo.'],
  ['03', 'Impressora térmica 58mm', 'Aceitou o pedido no celular ou computador, o cupom sai impresso direto no balcão da loja.'],
]

const INCLUSO_PLANO = [
  'Cardápio digital próprio sem comissão por pedido',
  'Pedidos para entrega ou retirada no balcão',
  'Acompanhamento do pedido em tempo real pelo cliente',
  'Painel completo com PDV, clientes e financeiro',
  'Impressora térmica 58mm em comodato na loja',
]

const WA_CONHECER = waLink(
  '5524992777262',
  'Olá! Quero conhecer o TudoAi Delivery e aproveitar o lançamento de R$ 49,90/mês com impressora térmica em comodato.',
)

export function PortalHome() {
  const [lojas, setLojas] = useState<Store[]>([])
  const [carregando, setCarregando] = useState(true)

  useEffect(() => {
    if (!supabase) {
      setLojas([demoStore])
      setCarregando(false)
      return
    }
    let ativo = true
    supabase
      .from('stores')
      .select('id,slug,name,segment,active,same_day_order,min_order,free_delivery_from')
      .eq('active', true)
      .order('created_at')
      .then(
        ({ data }) => {
          if (!ativo) return
          setLojas(
            (data ?? []).map((r) => ({
              id: String(r.id),
              slug: String(r.slug),
              name: String(r.name),
              segment: String(r.segment ?? 'geral'),
              active: Boolean(r.active),
              same_day_order: Boolean(r.same_day_order ?? true),
              min_order: Number(r.min_order ?? 20),
              free_delivery_from: Number(r.free_delivery_from ?? 80),
            })),
          )
          setCarregando(false)
        },
        () => {
          if (ativo) setCarregando(false)
        },
      )
    return () => { ativo = false }
  }, [])

  return (
    <main>
      {/* Hero + Card de Lançamento */}
      <section className="mx-auto max-w-5xl px-4 pb-10 pt-8 sm:px-5 lg:py-14">
        <div className="grid items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <p className="kicker">Lançamento TudoAi · A partir de R$ 49,90/mês · Impressora em comodato</p>
            <h1 className="titulo-hero mt-4">
              TudoAi <span className="italic text-laranja">Delivery</span>
            </h1>
            <p className="mt-3 text-xl font-extrabold leading-snug sm:text-2xl">
              Delivery de tudo pra sua loja vender sem comissão.
            </p>
            <p className="mt-3 text-base text-suave sm:text-lg">
              Cardápio digital, pedidos para entrega ou retirada e acompanhamento do pedido, direto no celular do cliente.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a className="btn gap-2" target="_blank" rel="noreferrer" href={WA_CONHECER}>
                Conhecer o TudoAi <ArrowRight size={17} />
              </a>
              <a href="#lojas" className="btn-contorno">
                Ver lojas ao vivo
              </a>
            </div>
          </div>

          {/* Card Oferta de Lançamento */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl border-2 border-laranja bg-card p-6 shadow-md">
              <div className="flex items-center justify-between gap-2">
                <span className="selo-destaque">Oferta de lançamento</span>
                <Printer size={20} className="text-laranja" />
              </div>

              <p className="mt-4 text-xs font-extrabold uppercase tracking-wider text-suave">
                A partir de R$ 49,90/mês · Impressora em comodato
              </p>

              <div className="mt-2 flex items-baseline gap-1.5">
                <span className="font-titulo text-4xl font-black text-laranja">R$ 49,90</span>
                <span className="text-sm font-bold text-suave">/mês</span>
              </div>
              <p className="mt-1 text-xs font-bold text-verde">
                Assine por 3 meses e ganhe a impressora térmica em comodato
              </p>

              <ul className="mt-4 space-y-2 border-t border-linha pt-4 text-sm">
                {INCLUSO_PLANO.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-verde" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <p className="mt-4 rounded-xl bg-creme p-3 text-xs leading-relaxed text-suave">
                Depois dos 3 meses, continua <b>R$ 49,90/mês, sem fidelidade</b> — a impressora fica na loja enquanto você for assinante, se cancelar é só devolver.
              </p>

              <a className="btn mt-4 w-full gap-2" target="_blank" rel="noreferrer" href={WA_CONHECER}>
                Conhecer o TudoAi <ArrowRight size={17} />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Faixa de Diferenciais */}
      <section aria-label="Destaques da plataforma" className="mx-auto max-w-5xl px-4 sm:px-5">
        <ul className="grid grid-cols-2 gap-3 rounded-2xl bg-[#16130F] px-5 py-4 text-[#F5F1E8] dark:border dark:border-linha sm:grid-cols-4">
          <li className="border-l-2 border-amarelo pl-3">
            <p className="flex items-center gap-1.5 font-titulo text-sm font-extrabold sm:text-base">
              <BadgePercent size={16} className="text-amarelo" /> Zero comissão
            </p>
            <p className="text-xs text-[#F5F1E8]/70">100% do pedido é da sua loja</p>
          </li>
          <li className="border-l-2 border-amarelo pl-3">
            <p className="flex items-center gap-1.5 font-titulo text-sm font-extrabold sm:text-base">
              <Printer size={16} className="text-amarelo" /> Impressora comodato
            </p>
            <p className="text-xs text-[#F5F1E8]/70">Plano 3 meses R$ 49,90/mês</p>
          </li>
          <li className="border-l-2 border-amarelo pl-3">
            <p className="flex items-center gap-1.5 font-titulo text-sm font-extrabold sm:text-base">
              <ShoppingBag size={16} className="text-amarelo" /> Entrega e retirada
            </p>
            <p className="text-xs text-[#F5F1E8]/70">App, WhatsApp e PDV balcão</p>
          </li>
          <li className="border-l-2 border-amarelo pl-3">
            <p className="flex items-center gap-1.5 font-titulo text-sm font-extrabold sm:text-base">
              <Smartphone size={16} className="text-amarelo" /> Direto no celular
            </p>
            <p className="text-xs text-[#F5F1E8]/70">Status ao vivo para o cliente</p>
          </li>
        </ul>
      </section>

      {/* Lojas no TudoAi */}
      <section id="lojas" className="mx-auto max-w-5xl px-4 py-10 sm:px-5">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <h2 className="text-xl font-black uppercase tracking-tight sm:text-2xl">Estabelecimentos no TudoAi</h2>
            <p className="mt-1 text-sm text-suave">Veja na prática como funciona o cardápio digital das lojas:</p>
          </div>
        </div>
        {carregando ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => <div key={i} className="h-32 animate-pulse rounded-2xl border border-linha bg-card" />)}
          </div>
        ) : lojas.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-linha bg-card p-6 text-center">
            <p className="font-bold">Ainda estamos conectando as lojas desta região.</p>
            <p className="mt-1 text-sm text-suave">Tem um bar, depósito, pizzaria ou lanchonete? Comece a vender sem comissão.</p>
            <a className="btn mt-4 gap-2" target="_blank" rel="noreferrer" href={WA_CONHECER}>
              Conhecer o TudoAi <ArrowRight size={17} />
            </a>
          </div>
        ) : (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {lojas.map((l) => (
              <li key={l.id}>
                <Link to={`/l/${l.slug}`} className="card-festa flex h-full flex-col justify-between p-5">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="selo-destaque">{SEGMENTO[l.segment] ?? l.segment}</span>
                      <StoreIcon size={16} className="text-suave" />
                    </div>
                    <h3 className="mt-3 text-lg font-extrabold">{l.name}</h3>
                    <p className="mt-1 text-xs text-suave">
                      Pedido mínimo R$ {l.min_order.toFixed(0)} · Frete grátis acima de R$ {l.free_delivery_from.toFixed(0)}
                    </p>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1 font-bold text-laranja">
                    Abrir cardápio <ArrowRight size={15} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Como funciona */}
      <section className="mx-auto max-w-5xl px-4 pb-10 sm:px-5">
        <h2 className="text-xl font-black uppercase tracking-tight sm:text-2xl">Simples de usar do pedido à entrega</h2>
        <ol className="mt-4 grid gap-3 sm:grid-cols-3">
          {BENEFICIOS.map(([n, t, d]) => (
            <li key={n} className="rounded-2xl border border-linha/80 bg-card p-5">
              <span className="font-titulo text-2xl font-black text-laranja">{n}</span>
              <h3 className="mt-2 text-base font-extrabold">{t}</h3>
              <p className="mt-1 text-sm text-suave">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Banner Final de Lançamento */}
      <section className="mx-auto max-w-5xl px-4 pb-12 sm:px-5">
        <div className="rounded-3xl border border-linha bg-card p-6 sm:p-8">
          <p className="text-xs font-extrabold uppercase tracking-wider text-laranja">
            A partir de R$ 49,90/mês · Impressora em comodato
          </p>
          <h2 className="mt-2 text-2xl font-black sm:text-3xl">
            Pronto para vender sem pagar comissão por pedido?
          </h2>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-suave sm:text-base">
            Assine por 3 meses a <b>R$ 49,90/mês</b> e ganhe a impressora térmica em comodato pra imprimir os pedidos na loja. Sem comissão por pedido. Depois dos 3 meses, continua R$ 49,90/mês, sem fidelidade — a impressora fica na loja enquanto você for assinante, se cancelar é só devolver.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <a className="btn gap-2" target="_blank" rel="noreferrer" href={WA_CONHECER}>
              Conhecer o TudoAi <ArrowRight size={17} />
            </a>
          </div>
        </div>
      </section>
    </main>
  )
}
