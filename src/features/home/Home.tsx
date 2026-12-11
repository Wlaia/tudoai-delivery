import { Link } from 'react-router-dom'
import { ComCatalogo } from '@/components/Estados'
import { Foto } from '@/components/Foto'
import { ItemCard } from '@/features/catalog/ItemCard'
import { PacoteCard } from '@/features/catalog/Pacotes'
import { waLink } from '@/lib/format'
import { HeroFundo } from './HeroFundo'

const passos = [
  ['01', 'Escolha', 'Monte seu pedido no catálogo ou escolha um combo pronto.'],
  ['02', 'Peça', 'Informe a data, o horário e o endereço — ou escolha a retirada. Sem pagar nada agora.'],
  ['03', 'Confirme', 'A gente confirma pelo WhatsApp e você paga por Pix, cartão ou dinheiro na entrega.'],
]

const faixa = [
  ['30–50 min', 'Tempo de entrega'],
  ['A partir de R$ 4,99', 'Taxa por bairro'],
  ['Pedido mínimo R$ 20', 'Para entregar'],
  ['Pix, cartão ou dinheiro', 'Pagamento na entrega'],
]

export const Home = () => (
  <ComCatalogo>
    {(c) => {
      const wa = c.settings.whatsapp
      const destaque = c.packages.filter((p) => p.featured)
      const itensDestaque = c.items.filter((i) => i.featured)
      const colagem = c.gallery.slice(0, 3)
      return (
        <main>
          <div className="relative isolate">
            <HeroFundo fotos={c.gallery.map((f) => f.path)} />
            <section className="mx-auto max-w-5xl px-5 pb-12 pt-10 lg:pt-14">
              <div className="lg:flex lg:items-center lg:gap-10">
                <div className="max-w-xl">
                  <p className="kicker">Lanche, pizza, mercado, bebida e mais</p>
                  <h1 className="titulo-hero mt-4">
                    Pediu.
                    <br />
                    <span className="italic text-laranja">Chegou.</span>
                  </h1>
                  <p className="mt-5 max-w-xl text-lg">Um só delivery para tudo: lanche, pizza, mercado, bebida e mais, com entrega rápida em Angra dos Reis.</p>
                  <div className="mt-6 flex flex-wrap gap-3">
                    <Link className="btn" to="/catalogo">Ver o catálogo</Link>
                    <a className="btn btn-claro" href="#como-funciona">Como funciona</a>
                  </div>
                </div>
                {colagem.length > 0 && (
                  <div className="relative mt-10 hidden shrink-0 sm:block lg:mt-0" aria-hidden="true">
                    <div className="grid grid-cols-2 gap-3">
                      <Foto path={colagem[0].path} alt="" className="aspect-[3/4] w-40 -rotate-3 rounded-2xl border-4 border-white object-cover shadow-lg" />
                      <Foto path={colagem[1]?.path ?? colagem[0].path} alt="" className="mt-8 aspect-[3/4] w-40 rotate-2 rounded-2xl border-4 border-white object-cover shadow-lg" />
                      <Foto path={colagem[2]?.path ?? colagem[0].path} alt="" className="col-span-2 mx-auto aspect-[16/9] w-64 -rotate-1 rounded-2xl border-4 border-white object-cover shadow-lg" />
                    </div>
                    <p className="selo-gratis absolute -bottom-4 left-1/2 -translate-x-1/2 whitespace-nowrap">
                      Entrega grátis acima de <strong>R$ 80</strong>
                    </p>
                  </div>
                )}
              </div>
            </section>
          </div>
          <section aria-label="Informações de entrega" className="bg-black py-6 text-white">
            <ul className="mx-auto grid max-w-5xl gap-4 px-5 sm:grid-cols-2 lg:grid-cols-4">
              {faixa.map(([valor, rotulo]) => (
                <li key={rotulo} className="border-l-4 border-amarelo pl-4">
                  <p className="font-titulo text-lg font-extrabold leading-tight">{valor}</p>
                  <p className="text-sm text-white/70">{rotulo}</p>
                </li>
              ))}
            </ul>
          </section>
          <section className="mx-auto max-w-5xl px-5 py-12">
            <h2 className="text-2xl font-extrabold">O que você quer hoje?</h2>
            <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {c.categories.map((x, n) => (
                <li key={x.id}>
                  <Link to={`/catalogo?cat=${x.slug}`} className={`card-festa relative flex min-h-[110px] items-end p-4 font-extrabold ${x.cover ? 'aspect-[4/3] text-white' : ''}`}>
                    {x.cover && <Foto path={x.cover} alt="" seed={n} className="absolute inset-0 h-full w-full object-cover" />}
                    {x.cover && <span className="absolute inset-0 bg-gradient-to-t from-black/75 to-transparent" />}
                    <span className="relative">{x.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
          {itensDestaque.length > 0 && (
            <section aria-labelledby="titulo-destaques" className="mx-auto max-w-5xl px-5 pb-12">
              <h2 id="titulo-destaques" className="text-2xl font-extrabold">Destaques</h2>
              <ul className="mt-4 grid gap-4 min-[480px]:grid-cols-2 lg:grid-cols-3">
                {itensDestaque.map((i, n) => (
                  <li key={i.id}>
                    <ItemCard item={i} i={n} />
                  </li>
                ))}
              </ul>
            </section>
          )}
          {destaque.length > 0 && (
            <section aria-labelledby="titulo-pacotes" className="mx-auto max-w-5xl px-5 pb-12">
              <h2 id="titulo-pacotes" className="text-2xl font-extrabold">Pacotes em destaque</h2>
              <ul className="mt-4 grid gap-4 min-[480px]:grid-cols-2 lg:grid-cols-3">
                {destaque.map((p, n) => (
                  <li key={p.id}>
                    <PacoteCard p={p} c={c} n={n} />
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section id="como-funciona" className="mx-auto max-w-5xl px-5 pb-12">
            <h2 className="text-2xl font-extrabold">Como funciona</h2>
            <ol className="mt-4 grid gap-4 sm:grid-cols-3">
              {passos.map(([n, t, d]) => (
                <li key={n} className="rounded-festa bg-card p-5">
                  <span className="font-titulo text-4xl font-black text-laranja">{n}</span>
                  <h3 className="mt-3 text-lg font-extrabold">{t}</h3>
                  <p className="mt-1">{d}</p>
                </li>
              ))}
            </ol>
          </section>
          <section className="mx-auto max-w-5xl px-5 pb-12">
            <div className="rounded-festa bg-macio p-6">
              <h2 className="text-2xl font-extrabold">Personalizar o modelo</h2>
              <p className="mt-2 max-w-2xl">Este é um modelo de delivery pronto para a sua loja: troque o nome, o WhatsApp, as taxas por bairro e o catálogo no painel de administração — sem mexer no código.</p>
              <Link className="btn mt-4" to="/admin">Abrir o painel</Link>
            </div>
          </section>
          {c.testimonials.length > 0 && (
            <section className="mx-auto max-w-5xl px-5 pb-12">
              <h2 className="text-2xl font-extrabold">Quem já pediu com a gente</h2>
              <ul className="mt-4 grid gap-4 sm:grid-cols-2">
                {c.testimonials.map((t) => (
                  <li key={t.author} className="rounded-festa bg-card p-5">
                    <blockquote>“{t.body}”</blockquote>
                    <p className="mt-2 font-bold">— {t.author}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {c.gallery.length > 0 && (
            <section aria-labelledby="titulo-galeria" className="mx-auto max-w-5xl px-5 pb-12">
              <h2 id="titulo-galeria" className="text-2xl font-extrabold">Galeria</h2>
              <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {c.gallery.map((f, n) => (
                  <li key={f.path}>
                    <Foto path={f.path} alt={`Foto ${n + 1}`} seed={n} className="aspect-square w-full rounded-festa" />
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
