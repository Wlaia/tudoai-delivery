import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Search } from 'lucide-react'
import { ComCatalogo } from '@/components/Estados'
import { Foto } from '@/components/Foto'
import { ItemCard } from '@/features/catalog/ItemCard'
import { PacoteCard } from '@/features/catalog/Pacotes'
import { useStore } from '@/features/store/StoreContext'
import { HeroFundo } from './HeroFundo'

const passos = [
  ['01', 'Escolha no cardápio', 'Navegue pelas categorias, monte seu pedido ou escolha um combo pronto.'],
  ['02', 'Entrega ou retirada', 'Informe seu CEP para calcular a taxa por bairro ou escolha retirar sem taxa.'],
  ['03', 'Pague e acompanhe', 'Acompanhe o status em tempo real e pague via Pix (QR ou copia e cola) após o aceite.'],
]

const faixa = [
  ['30–50 min', 'Entrega rápida'],
  ['Frete grátis', 'Acima de R$ 80'],
  ['Pedido mínimo', 'R$ 20 em itens'],
  ['Pix ou retirada', 'Sem taxa no local'],
]

export const Home = () => {
  const [busca, setBusca] = useState('')
  const navigate = useNavigate()
  const { href } = useStore()

  const buscar = (e: FormEvent) => {
    e.preventDefault()
    const q = busca.trim()
    navigate(href(q ? `/catalogo?q=${encodeURIComponent(q)}` : '/catalogo'))
  }

  return (
    <ComCatalogo>
      {(c) => {
        const destaque = c.packages.filter((p) => p.featured)
        const itensDestaque = c.items.filter((i) => i.featured)
        const colagem = c.gallery.slice(0, 3)
        return (
          <main>
            <div className="relative isolate">
              <HeroFundo fotos={c.gallery.map((f) => f.path)} />
              <section className="mx-auto max-w-5xl px-4 pb-8 pt-6 sm:px-5 lg:py-12">
                <div className="lg:flex lg:items-center lg:justify-between lg:gap-10">
                  <div className="max-w-xl">
                    <p className="kicker">Açaí, hambúrguer, pizza e bebidas</p>
                    <h1 className="titulo-hero mt-3">
                      PEDIU.
                      <br />
                      <span className="italic text-laranja">CHEGOU.</span>
                    </h1>
                    <p className="mt-3 text-base text-suave sm:text-lg">
                      Um delivery só, pra tudo que você precisa — direto na sua porta ou retirada sem taxa em Angra dos Reis.
                    </p>
                    <form onSubmit={buscar} className="mt-5 flex gap-2">
                      <label className="flex min-h-[46px] flex-1 items-center gap-2 rounded-full border border-linha bg-card px-4 shadow-sm">
                        <Search size={18} className="shrink-0 text-suave" aria-hidden="true" />
                        <input
                          type="search"
                          value={busca}
                          onChange={(e) => setBusca(e.target.value)}
                          placeholder="O que você quer hoje?"
                          aria-label="Buscar no cardápio"
                          className="w-full bg-transparent text-sm text-tinta outline-none placeholder:text-suave sm:text-base"
                        />
                      </label>
                      <button type="submit" className="btn shrink-0">Buscar</button>
                    </form>
                    <div className="mt-4 flex flex-wrap items-center gap-3">
                      <Link className="btn" to={href('/catalogo')}>Ver o catálogo</Link>
                      <Link className="btn-contorno" to={href('/pacotes')}>Combos e pacotes</Link>
                    </div>
                  </div>
                  {colagem.length > 0 && (
                    <div className="relative mt-8 hidden shrink-0 sm:block lg:mt-0" aria-hidden="true">
                      <div className="grid grid-cols-2 gap-3">
                        <Foto path={colagem[0].path} alt="" className="aspect-[3/4] w-36 -rotate-2 rounded-2xl border-4 border-white object-cover shadow-lg" />
                        <Foto path={colagem[1]?.path ?? colagem[0].path} alt="" className="mt-6 aspect-[3/4] w-36 rotate-2 rounded-2xl border-4 border-white object-cover shadow-lg" />
                        <Foto path={colagem[2]?.path ?? colagem[0].path} alt="" className="col-span-2 mx-auto aspect-[16/9] w-60 -rotate-1 rounded-2xl border-4 border-white object-cover shadow-lg" />
                      </div>
                      <p className="selo-oferta absolute -bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap shadow-lg">
                        Frete grátis acima de R$ 80
                      </p>
                    </div>
                  )}
                </div>
              </section>
            </div>

            <section aria-label="Informações de entrega" className="mx-auto max-w-5xl px-4 sm:px-5">
              <ul className="grid grid-cols-2 gap-3 rounded-2xl bg-[#16130F] px-5 py-4 text-[#F5F1E8] dark:border dark:border-linha sm:grid-cols-4">
                {faixa.map(([valor, rotulo]) => (
                  <li key={rotulo} className="border-l-2 border-amarelo pl-3">
                    <p className="font-titulo text-sm font-extrabold leading-tight sm:text-base">{valor}</p>
                    <p className="text-xs text-[#F5F1E8]/70">{rotulo}</p>
                  </li>
                ))}
              </ul>
            </section>

            <section className="mx-auto max-w-5xl px-4 py-8 sm:px-5">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="text-xl font-black uppercase tracking-tight sm:text-2xl">O que você quer hoje?</h2>
                <Link to={href('/catalogo')} className="text-sm font-bold text-laranja hover:underline">Ver tudo</Link>
              </div>
              <ul className="mt-3 flex gap-3 overflow-x-auto pb-2 sm:grid sm:grid-cols-3 sm:overflow-visible sm:pb-0 lg:grid-cols-4">
                {c.categories.map((x, n) => (
                  <li key={x.id} className="w-36 shrink-0 sm:w-auto">
                    <Link to={href(`/catalogo?cat=${x.slug}`)} className={`card-festa relative flex min-h-[96px] items-end p-3.5 text-sm font-extrabold sm:min-h-[110px] sm:text-base ${x.cover ? 'aspect-[4/3] text-white' : ''}`}>
                      {x.cover && <Foto path={x.cover} alt="" seed={n} className="absolute inset-0 h-full w-full object-cover" />}
                      {x.cover && <span className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />}
                      <span className="relative leading-tight">{x.name}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>

            {itensDestaque.length > 0 && (
              <section aria-labelledby="titulo-destaques" className="mx-auto max-w-5xl px-4 pb-10 sm:px-5">
                <div className="flex items-baseline justify-between gap-3">
                  <h2 id="titulo-destaques" className="text-xl font-black uppercase tracking-tight sm:text-2xl">Mais pedidos</h2>
                  <Link to={href('/catalogo')} className="text-sm font-bold text-laranja hover:underline">Cardápio completo</Link>
                </div>
                <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {itensDestaque.map((i, n) => (
                    <li key={i.id}>
                      <ItemCard item={i} i={n} />
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {destaque.length > 0 && (
              <section aria-labelledby="titulo-pacotes" className="mx-auto max-w-5xl px-4 pb-10 sm:px-5">
                <div className="flex items-baseline justify-between gap-3">
                  <h2 id="titulo-pacotes" className="text-xl font-black uppercase tracking-tight sm:text-2xl">Combos em destaque</h2>
                  <Link to={href('/pacotes')} className="text-sm font-bold text-laranja hover:underline">Ver todos</Link>
                </div>
                <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {destaque.map((p, n) => (
                    <li key={p.id}>
                      <PacoteCard p={p} c={c} n={n} />
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section id="como-funciona" className="mx-auto max-w-5xl px-4 pb-10 sm:px-5">
              <h2 className="text-xl font-black uppercase tracking-tight sm:text-2xl">Como pedir</h2>
              <ol className="mt-3 grid gap-3 sm:grid-cols-3">
                {passos.map(([n, t, d]) => (
                  <li key={n} className="rounded-2xl border border-linha/80 bg-card p-4">
                    <span className="font-titulo text-2xl font-black text-laranja">{n}</span>
                    <h3 className="mt-1 text-base font-extrabold">{t}</h3>
                    <p className="mt-1 text-sm text-suave">{d}</p>
                  </li>
                ))}
              </ol>
            </section>

            {c.testimonials.length > 0 && (
              <section className="mx-auto max-w-5xl px-4 pb-10 sm:px-5">
                <h2 className="text-xl font-black uppercase tracking-tight sm:text-2xl">Quem já pediu com a gente</h2>
                <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                  {c.testimonials.map((t) => (
                    <li key={t.author} className="rounded-2xl border border-linha/80 bg-card p-4">
                      <blockquote className="text-sm sm:text-base">“{t.body}”</blockquote>
                      <p className="mt-2 text-sm font-bold text-suave">— {t.author}</p>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {c.gallery.length > 0 && (
              <section aria-labelledby="titulo-galeria" className="mx-auto max-w-5xl px-4 pb-10 sm:px-5">
                <h2 id="titulo-galeria" className="text-xl font-black uppercase tracking-tight sm:text-2xl">Galeria</h2>
                <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {c.gallery.map((f, n) => (
                    <li key={f.path}>
                      <Foto path={f.path} alt={`Foto ${n + 1}`} seed={n} className="aspect-square w-full rounded-2xl" />
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-sm text-suave">
                  Mais fotos no Instagram{' '}
                  <a className="underline" href={`https://instagram.com/${c.settings.instagram}`}>
                    @{c.settings.instagram}
                  </a>
                  .
                </p>
              </section>
            )}
          </main>
        )
      }}
    </ComCatalogo>
  )
}
