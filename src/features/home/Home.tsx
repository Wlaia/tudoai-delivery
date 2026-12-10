import { Link } from 'react-router-dom'
import { ComCatalogo } from '@/components/Estados'
import { Foto } from '@/components/Foto'
import { ItemCard } from '@/features/catalog/ItemCard'
import { PacoteCard } from '@/features/catalog/Pacotes'
import { waLink } from '@/lib/format'
import { HeroFundo } from './HeroFundo'

const passos = [
  ['1', 'Escolha', 'Monte seu pedido com brinquedos, buffet e doces, ou um pacote pronto.'],
  ['2', 'Pré-reserve', 'Informe data, local e convidados. Sem pagar nada agora.'],
  ['3', 'Confirme', 'A gente aceita pelo WhatsApp e você garante a data com o sinal.'],
]

export const Home = () => (
  <ComCatalogo>{(c) => {
    const wa = c.settings.whatsapp
    const destaque = c.packages.filter((p) => p.featured)
    const itensDestaque = c.items.filter((i) => i.featured)
    return (
      <main>
        <div className="relative isolate">
        <HeroFundo fotos={c.gallery.map((f) => f.path)} />
        <section className="mx-auto max-w-5xl px-5 pb-12 pt-10">
          <p className="font-bold text-laranja">Parque Mambucaba · Angra dos Reis</p>
          <h1 className="mt-2 text-4xl font-extrabold leading-tight sm:text-6xl">Bem Me Quer<br />Festas e Eventos</h1>
          <p className="mt-4 max-w-xl text-lg">Mais de 10 anos fazendo festas inesquecíveis: brinquedos, buffet, doces e produção.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link className="btn" to="/catalogo">Montar minha festa</Link>
            <a className="btn btn-claro" href={waLink(wa, 'Olá! Quero um orçamento.')}>Falar no WhatsApp</a>
          </div>
        </section>
        </div>

        {itensDestaque.length > 0 && (
          <section aria-labelledby="titulo-destaques" className="mx-auto max-w-5xl px-5 pb-12">
            <h2 id="titulo-destaques" className="text-2xl font-extrabold">Destaques</h2>
            <ul className="mt-4 grid gap-4 min-[480px]:grid-cols-2 lg:grid-cols-3">
              {itensDestaque.map((i, n) => <li key={i.id}><ItemCard item={i} i={n} /></li>)}
            </ul>
          </section>
        )}

        <section className="mx-auto max-w-5xl px-5 pb-12">
          <h2 className="text-2xl font-extrabold">O que a gente faz</h2>
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {c.categories.map((x, n) => (
              <li key={x.id}>
                <Link to={`/catalogo?cat=${x.slug}`} className={`card-festa relative flex min-h-[110px] items-end p-4 font-extrabold ${x.cover ? 'aspect-[4/3] text-white' : ''}`}>
                  <Foto path={x.cover} alt="" seed={n} className={`absolute inset-0 -z-0 h-full w-full ${x.cover ? '' : 'opacity-30'}`} />
                  {x.cover && <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/75 to-transparent" />}
                  <span className="relative">{x.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {destaque.length > 0 && (
          <section className="mx-auto max-w-5xl px-5 pb-12">
            <h2 className="text-2xl font-extrabold">Pacotes em destaque</h2>
            <ul className="mt-4 grid gap-4 min-[480px]:grid-cols-2">
              {destaque.map((p, n) => <li key={p.id}><PacoteCard p={p} c={c} n={n} /></li>)}
            </ul>
          </section>
        )}

        <section className="bg-amarelo/30 px-5 py-12">
          <div className="mx-auto max-w-5xl">
            <h2 className="text-2xl font-extrabold">Como funciona</h2>
            <ol className="mt-4 grid gap-4 sm:grid-cols-3">
              {passos.map(([n, t, d]) => (
                <li key={n} className="rounded-festa bg-white p-5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-laranja font-extrabold text-white">{n}</span>
                  <h3 className="mt-3 text-lg font-extrabold">{t}</h3><p className="mt-1">{d}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {c.testimonials.length > 0 && (
          <section className="mx-auto max-w-5xl px-5 py-12">
            <h2 className="text-2xl font-extrabold">Quem já festejou com a gente</h2>
            <ul className="mt-4 grid gap-4 sm:grid-cols-2">
              {c.testimonials.map((t) => (
                <li key={t.id} className="rounded-festa bg-white p-5"><blockquote>“{t.body}”</blockquote><p className="mt-2 font-bold">— {t.author}</p></li>
              ))}
            </ul>
          </section>
        )}

        <section aria-labelledby="titulo-galeria" className="mx-auto max-w-5xl px-5">
          {c.gallery.length > 0 && (
            <>
              <h2 id="titulo-galeria" className="text-2xl font-extrabold">Galeria</h2>
              <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {c.gallery.map((f, n) => <li key={f.id}><Foto path={f.path} alt={`Foto de festa ${n + 1}`} seed={n} className="aspect-square w-full rounded-festa" /></li>)}
              </ul>
            </>
          )}
          <p className="mt-3 text-sm text-tinta/70">Mais fotos no Instagram <a className="font-bold underline" href={`https://instagram.com/${c.settings.instagram}`}>@{c.settings.instagram}</a>.</p>
        </section>
      </main>
    )
  }}</ComCatalogo>
)
