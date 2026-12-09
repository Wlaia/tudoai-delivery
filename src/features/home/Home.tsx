const categorias = ['Plataforma 360', 'Carretinha', 'Futebol de sabão', 'Buffet', 'Doces finos', 'Bolos', 'Salgados', 'Produção', 'Delivery']
const WA = 'https://wa.me/5524999034081'

export const Home = () => (
  <main>
    <section className="mx-auto max-w-5xl px-5 pb-12 pt-10">
      <p className="font-bold text-laranja">Parque Mambucaba · Angra dos Reis</p>
      <h1 className="mt-2 text-4xl font-extrabold leading-tight sm:text-6xl">Bem Me Quer<br />Festas e Eventos</h1>
      <p className="mt-4 max-w-xl text-lg">Mais de 10 anos fazendo festas inesquecíveis: brinquedos, buffet, doces e produção.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <a className="btn" href="/catalogo">Montar minha festa</a>
        <a className="btn btn-claro" href={WA}>Falar no WhatsApp</a>
      </div>
    </section>
    <section className="mx-auto max-w-5xl px-5 pb-16">
      <h2 className="text-2xl font-extrabold">O que a gente faz</h2>
      <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {categorias.map((c) => (
          <li key={c} className="flex min-h-[88px] items-end rounded-festa bg-white p-4 font-bold shadow-sm">{c}</li>
        ))}
      </ul>
    </section>
  </main>
)
