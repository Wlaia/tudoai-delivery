import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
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
  ['01', 'Cardápio pronto no celular', 'Categorias, tamanhos, adicionais, combos e taxa de entrega automática por CEP/bairro.'],
  ['02', 'Pedido direto sem comissão', 'Cliente escolhe Pix na maquininha, crédito, débito ou dinheiro com troco e acompanha em tempo real.'],
  ['03', 'Impressão 58mm no celular', 'Ao aceitar o pedido no painel, o cupom sai direto na sua impressora térmica Bluetooth.'],
]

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
      <section className="mx-auto max-w-5xl px-4 pb-10 pt-8 sm:px-5 lg:py-14">
        <div className="max-w-2xl">
          <p className="kicker">Delivery para bares, depósitos, lanchonetes e pizzarias</p>
          <h1 className="titulo-hero mt-4">
            PEDIU.
            <br />
            <span className="italic text-laranja">CHEGOU.</span>
          </h1>
          <p className="mt-4 text-base text-suave sm:text-lg">
            Plataforma de delivery direto ao ponto: cada estabelecimento tem seu próprio cardápio, painel de pedidos no celular e impressão térmica 58mm.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <a href="#lojas" className="btn">Ver lojas abertas</a>
            <a
              className="btn-contorno"
              target="_blank"
              rel="noreferrer"
              href={waLink('5524992777262', 'Olá! Quero cadastrar meu estabelecimento no TudoAí Delivery.')}
            >
              Quero minha loja no TudoAí
            </a>
          </div>
        </div>
      </section>

      <section aria-label="Destaques da plataforma" className="mx-auto max-w-5xl px-4 sm:px-5">
        <ul className="grid grid-cols-2 gap-3 rounded-2xl bg-[#16130F] px-5 py-4 text-[#F5F1E8] dark:border dark:border-linha sm:grid-cols-4">
          <li className="border-l-2 border-amarelo pl-3">
            <p className="font-titulo text-sm font-extrabold sm:text-base">Zero comissão</p>
            <p className="text-xs text-[#F5F1E8]/70">Pedido direto com a loja</p>
          </li>
          <li className="border-l-2 border-amarelo pl-3">
            <p className="font-titulo text-sm font-extrabold sm:text-base">Multi-lojas</p>
            <p className="text-xs text-[#F5F1E8]/70">Bares, depósitos e lanches</p>
          </li>
          <li className="border-l-2 border-amarelo pl-3">
            <p className="font-titulo text-sm font-extrabold sm:text-base">Impressão 58mm</p>
            <p className="text-xs text-[#F5F1E8]/70">Cupom direto pelo celular</p>
          </li>
          <li className="border-l-2 border-amarelo pl-3">
            <p className="font-titulo text-sm font-extrabold sm:text-base">Pix, cartão e dinheiro</p>
            <p className="text-xs text-[#F5F1E8]/70">Pagamento na entrega</p>
          </li>
        </ul>
      </section>

      <section id="lojas" className="mx-auto max-w-5xl px-4 py-10 sm:px-5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-xl font-black uppercase tracking-tight sm:text-2xl">Estabelecimentos no TudoAí</h2>
        </div>
        {carregando ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => <div key={i} className="h-28 animate-pulse rounded-2xl border border-linha bg-card" />)}
          </div>
        ) : lojas.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-linha bg-card p-6 text-center">
            <p className="font-bold">Ainda estamos conectando as lojas desta região.</p>
            <p className="mt-1 text-sm text-suave">Tem um bar, depósito, pizzaria ou lanchonete? Cadastre seu estabelecimento agora.</p>
            <a
              className="btn mt-4"
              target="_blank"
              rel="noreferrer"
              href={waLink('5524992777262', 'Olá! Quero cadastrar minha loja no TudoAí Delivery.')}
            >
              Cadastrar minha loja no WhatsApp
            </a>
          </div>
        ) : (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {lojas.map((l) => (
              <li key={l.id}>
                <Link to={`/l/${l.slug}`} className="card-festa flex h-full flex-col justify-between p-5">
                  <div>
                    <span className="selo-destaque">{SEGMENTO[l.segment] ?? l.segment}</span>
                    <h3 className="mt-3 text-lg font-extrabold">{l.name}</h3>
                    <p className="mt-1 text-xs text-suave">
                      Pedido mínimo R$ {l.min_order.toFixed(0)} · Frete grátis acima de R$ {l.free_delivery_from.toFixed(0)}
                    </p>
                  </div>
                  <span className="mt-4 inline-flex items-center font-bold text-laranja">
                    Ver cardápio ›
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mx-auto max-w-5xl px-4 pb-12 sm:px-5">
        <h2 className="text-xl font-black uppercase tracking-tight sm:text-2xl">Para o seu negócio</h2>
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
    </main>
  )
}
