import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, BellRing, CheckCircle2, Plus, Printer, Smartphone } from 'lucide-react'
import { demoStore } from '@/lib/demoData'
import { waLink } from '@/lib/format'
import { supabase } from '@/lib/supabase'
import { MuralFotos } from './MuralFotos'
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

const FOTO = (nome: string) => `/home/${nome}.jpg`

// capa do cartão da loja conforme o ramo
const CAPA: Record<string, string> = {
  acai: 'acai-tigela',
  hamburguer: 'hamburguer-artesanal',
  pizza: 'pizza-calabresa',
  bar: 'whisky-combo',
  deposito: 'cerveja-heineken',
  lanchonete: 'hamburguer-artesanal',
  geral: 'combo-suco-burger-acai',
}

const VITRINE = [
  ['hamburguer-artesanal', 'Lanches'],
  ['acai-tigela', 'Açaí'],
  ['pizza-calabresa', 'Pizza'],
  ['cerveja-heineken', 'Bebidas'],
  ['combo-suco-burger-acai', 'Combos'],
  ['gelo-carvao', 'Gelo e carvão'],
]

// ilustração do cardápio no celular (não é uma loja real)
const NO_CELULAR = [
  ['hamburguer-artesanal', 'Smash duplo', 'R$ 29,90'],
  ['acai-copo', 'Açaí 500 ml', 'R$ 22,00'],
  ['pizza-calabresa', 'Pizza calabresa', 'R$ 49,90'],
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

  const titulo = 'text-3xl font-black uppercase leading-[0.95] tracking-tight sm:text-4xl'

  return (
    <main className="overflow-x-clip">
      {/* Topo: a promessa e o produto funcionando */}
      <section className="relative isolate flex min-h-[calc(100svh-4rem)] flex-col overflow-hidden text-white [&_a:focus-visible]:outline-white">
        <MuralFotos />
        <div className="mx-auto grid w-full max-w-5xl flex-1 content-between items-center gap-10 px-4 pt-9 sm:px-5 lg:grid-cols-12 lg:content-stretch lg:gap-6 lg:pt-14">
          <div className="lg:col-span-7 lg:pb-14">
            <h1 className="text-[clamp(2.1rem,10.4vw,2.6rem)] font-black uppercase leading-[0.95] tracking-[-0.035em] sm:text-6xl lg:text-[4.25rem]">
              Delivery de tudo pra sua loja vender <span className="mt-1 inline-block whitespace-nowrap bg-amarelo px-2 text-[#16130f]">sem comissão.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg font-semibold leading-snug">
              Cardápio digital, pedidos para entrega ou retirada e acompanhamento do pedido, direto no celular do cliente.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <a className="btn !min-h-[54px] gap-2 !bg-amarelo !text-base !text-[#16130f]" target="_blank" rel="noreferrer" href={WA_CONHECER}>
                Conhecer o TudoAi <ArrowRight size={19} />
              </a>
              <a href="#lojas" className="inline-flex min-h-[54px] items-center justify-center rounded-full border-2 border-white/70 px-5 font-extrabold hover:bg-white/10">
                Ver lojas ao vivo
              </a>
            </div>
            <p className="mt-4 text-sm font-bold">A partir de R$ 49,90/mês, com impressora térmica em comodato.</p>
          </div>

          <div className="relative mx-auto w-full max-w-[340px] lg:col-span-5 lg:self-end" aria-hidden="true">
            {/* celular */}
            <div className="mx-auto h-[390px] w-[260px] overflow-hidden rounded-t-[2.4rem] border-[9px] border-b-0 border-[#16130f] bg-[#f3f3f0] text-[#16130f] shadow-[0_24px_50px_-12px_rgba(0,0,0,0.55)]">
              <div className="mx-auto mt-2 h-1.5 w-16 rounded-full bg-[#16130f]" />
              <p className="px-3 pt-3 font-titulo text-lg font-black uppercase leading-none">Sua loja</p>
              <p className="flex items-center gap-1.5 px-3 pt-1 text-[11px] font-bold"><span className="h-2 w-2 rounded-[50%] bg-verde" /> Aberto agora</p>
              <div className="mt-3 flex gap-1.5 px-3 text-[11px] font-extrabold">
                <span className="rounded-full bg-laranja px-2.5 py-1 text-white">Lanches</span>
                <span className="rounded-full border border-[#ddd9d0] bg-white px-2.5 py-1">Açaí</span>
                <span className="rounded-full border border-[#ddd9d0] bg-white px-2.5 py-1">Pizza</span>
              </div>
              <ul className="mt-3 space-y-2 px-3">
                {NO_CELULAR.map(([foto, nome, preco]) => (
                  <li key={nome} className="flex items-center gap-2.5 rounded-xl bg-white p-2">
                    <img src={FOTO(foto)} alt="" className="h-16 w-16 rounded-lg object-cover" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-extrabold">{nome}</span>
                      <span className="block text-xs font-bold text-[#6f6a61]">{preco}</span>
                    </span>
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-laranja text-white"><Plus size={16} /></span>
                  </li>
                ))}
              </ul>
            </div>
            {/* aviso de pedido novo */}
            <div className="home-aviso absolute -top-7 left-0 flex items-center gap-2.5 rounded-xl bg-white py-2.5 pl-2.5 pr-4 text-[#16130f] shadow-[0_14px_30px_-8px_rgba(0,0,0,0.45)] sm:-left-6">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-verde text-white"><BellRing size={20} /></span>
              <span>
                <span className="block text-sm font-black">Pedido novo!</span>
                <span className="block text-xs font-bold text-[#6f6a61]">R$ 51,90 · Entrega</span>
              </span>
            </div>
            <Cupom className="absolute bottom-4 right-0 sm:-right-4" />
          </div>
        </div>
      </section>

      {/* Fotos: o que dá para vender */}
      <section aria-label="O que dá para vender" className="bg-[#16130f] py-4">
        <ul className="sem-barra mx-auto flex max-w-5xl snap-x gap-3 overflow-x-auto px-4 sm:px-5 lg:grid lg:grid-cols-6">
          {VITRINE.map(([foto, nome]) => (
            <li key={nome} className="relative w-40 shrink-0 snap-start overflow-hidden rounded-2xl lg:w-auto">
              <img src={FOTO(foto)} alt="" loading="lazy" className="aspect-[4/5] w-full object-cover" />
              <p className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent px-3 pb-2.5 pt-8 font-titulo text-base font-black uppercase leading-none text-white">{nome}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* Lojas no TudoAi */}
      <section id="lojas" className="mx-auto max-w-5xl scroll-mt-24 px-4 py-12 sm:px-5">
        <h2 className={titulo}>Veja funcionando</h2>
        <p className="mt-2 text-suave">Abra o cardápio de uma loja e faça o caminho do seu cliente.</p>
        {carregando ? (
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => <div key={i} className="h-60 animate-pulse rounded-2xl border border-linha bg-card" />)}
          </div>
        ) : lojas.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-linha bg-card p-6 text-center">
            <p className="font-bold">Ainda estamos conectando as lojas desta região.</p>
            <p className="mt-1 text-sm text-suave">Tem um bar, depósito, pizzaria ou lanchonete? Comece a vender sem comissão.</p>
          </div>
        ) : (
          <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {lojas.map((l) => (
              <li key={l.id}>
                <Link to={`/l/${l.slug}`} className="card-festa group flex h-full flex-col">
                  <div className="relative h-44 overflow-hidden">
                    <img src={FOTO(CAPA[l.segment] ?? CAPA.geral)} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                    <span className="selo-destaque absolute left-3 top-3">{SEGMENTO[l.segment] ?? l.segment}</span>
                  </div>
                  <div className="flex flex-1 flex-col p-4">
                    <h3 className="text-xl font-black">{l.name}</h3>
                    <p className="mt-1 text-sm text-suave">
                      Pedido mínimo R$ {l.min_order.toFixed(0)} · Frete grátis acima de R$ {l.free_delivery_from.toFixed(0)}
                    </p>
                    <span className="btn mt-4 w-full gap-2">Abrir cardápio <ArrowRight size={16} /></span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Do pedido à entrega */}
      <section className="bg-amarelo text-[#16130f]">
        <div className="mx-auto max-w-5xl px-4 py-12 sm:px-5">
          <h2 className={titulo}>Do pedido à entrega</h2>
          <ol className="mt-7 space-y-8 md:grid md:grid-cols-3 md:gap-6 md:space-y-0">
            {([
              [Smartphone, 'O cliente pede no celular', 'Categorias, tamanhos, adicionais, combos e taxa de entrega automática por bairro.'],
              [BellRing, 'O pedido cai no seu painel', 'Vem pelo link ou você lança no PDV (balcão e WhatsApp), com acompanhamento ao vivo.'],
              [Printer, 'O cupom sai no balcão', 'Aceitou no celular ou computador, a impressora térmica 58mm imprime direto na loja.'],
            ] as const).map(([Icone, t, d]) => (
              <li key={t} className="flex gap-4 md:block">
                <span className="flex h-16 w-16 shrink-0 rotate-[-4deg] items-center justify-center rounded-2xl bg-[#16130f] text-amarelo">
                  <Icone size={30} />
                </span>
                <div>
                  <h3 className="text-xl font-black leading-tight md:mt-4">{t}</h3>
                  <p className="mt-1.5 font-medium leading-snug">{d}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Oferta de lançamento: o preço aparece uma vez, grande */}
      <section className="bg-[#16130f] text-[#f5f1e8] [&_a:focus-visible]:outline-white">
        <div className="mx-auto grid max-w-5xl gap-8 px-4 py-12 sm:px-5 md:grid-cols-2 md:items-center">
          <div>
            <h2 className={titulo}>Pronto para vender sem pagar comissão por pedido?</h2>
            <p className="mt-6 flex items-baseline gap-2">
              <span className="font-titulo text-[4.2rem] font-black leading-none tracking-[-0.04em] text-amarelo sm:text-8xl">49,90</span>
              <span className="font-bold">R$/mês</span>
            </p>
            <p className="mt-3 text-lg font-extrabold leading-snug">Assine por 3 meses e ganhe a impressora térmica em comodato.</p>
          </div>
          <div>
            <ul className="space-y-3">
              {INCLUSO_PLANO.map((item) => (
                <li key={item} className="flex items-start gap-3 font-semibold">
                  <CheckCircle2 size={22} className="shrink-0 text-amarelo" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <a className="btn mt-6 !min-h-[54px] w-full gap-2 !text-base" target="_blank" rel="noreferrer" href={WA_CONHECER}>
              Conhecer o TudoAi <ArrowRight size={19} />
            </a>
            <p className="mt-3 text-sm leading-relaxed text-[#f5f1e8]/75">
              Depois dos 3 meses, continua R$ 49,90/mês, sem fidelidade. A impressora fica na loja enquanto você for assinante; se cancelar, é só devolver.
            </p>
          </div>
        </div>
      </section>
    </main>
  )
}

function Cupom({ className }: { className: string }) {
  return (
    <div className={`home-cupom w-36 rotate-[4deg] bg-white px-3 pb-3 pt-2.5 font-estreita text-[11px] font-bold leading-tight text-[#16130f] shadow-[0_14px_30px_-8px_rgba(0,0,0,0.5)] ${className}`}>
      <p className="text-center text-xs uppercase">Pedido #A1B2</p>
      <p className="my-1.5 border-t border-dashed border-[#16130f]" />
      <p className="flex justify-between"><span>1x Smash duplo</span><span>29,90</span></p>
      <p className="flex justify-between"><span>1x Açaí 500</span><span>22,00</span></p>
      <p className="my-1.5 border-t border-dashed border-[#16130f]" />
      <p className="flex justify-between text-sm font-black"><span>TOTAL</span><span>51,90</span></p>
    </div>
  )
}
