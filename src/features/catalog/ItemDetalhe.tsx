import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ComCatalogo, Vazio } from '@/components/Estados'
import { Foto } from '@/components/Foto'
import { brl } from '@/lib/format'
import { useCart } from '@/features/cart/CartContext'
import { useStore } from '@/features/store/StoreContext'
import { EscolhaOpcoes, temRegras } from './EscolhaOpcoes'

export const ItemDetalhe = () => {
  const { id } = useParams()
  const { add } = useCart()
  const { href } = useStore()
  const [foto, setFoto] = useState(0)
  const [ok, setOk] = useState(false)
  return (
    <ComCatalogo>{(c) => {
      const item = c.items.find((i) => i.id === id)
      if (!item) return <main className="mx-auto max-w-md px-5 py-16"><Vazio>Item não encontrado. <Link className="underline" to={href('/catalogo')}>Ver catálogo</Link></Vazio></main>
      const fotos = item.photos.length ? item.photos : [null]
      return (
        <main className="mx-auto max-w-5xl px-5 py-8 md:grid md:grid-cols-2 md:gap-8">
          <div>
            <Foto path={fotos[foto]} alt={item.name} className="aspect-[4/3] w-full rounded-festa" />
            {fotos.length > 1 && (
              <div className="mt-2 flex gap-2 overflow-x-auto">
                {fotos.map((f, n) => (
                  <button key={n} aria-label={`Foto ${n + 1}`} aria-pressed={n === foto} onClick={() => setFoto(n)}
                    className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 ${n === foto ? 'border-laranja' : 'border-transparent'}`}>
                    <Foto path={f} alt="" seed={n} className="h-full w-full" />
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="mt-6 md:mt-0">
            <Link to={href('/catalogo')} className="inline-flex min-h-[44px] items-center font-bold text-laranja">← Catálogo</Link>
            <h1 className="text-3xl font-extrabold">{item.name}</h1>
            <p className="mt-2 text-2xl font-bold text-laranja">{item.old_price != null && item.old_price > item.price && <s className="mr-2 text-base font-semibold text-suave">{brl(item.old_price)}</s>}{item.price_from && <span className="text-base font-semibold text-tinta/70">a partir de </span>}{brl(item.price)}{item.price_mode === 'por_pessoa' && <span className="text-sm font-semibold text-tinta/70"> por pessoa</span>}</p>
            <p className="mt-4">{item.description || item.short_description}</p>
            {item.includes.length > 0 && (
              <>
                <h2 className="mt-5 text-xl font-extrabold">O que está incluso</h2>
                <ul className="mt-2 list-inside list-disc">{item.includes.map((x) => <li key={x}>{x}</li>)}</ul>
              </>
            )}
            {temRegras(item) ? (
              <EscolhaOpcoes key={item.id} item={item} onAdd={(sel, qty, price, details) => { add({ kind: 'item', id: item.id, name: item.name, price, sel, details }, qty); setOk(true) }} />
            ) : (
              <button className="btn mt-6 w-full sm:w-auto" onClick={() => { add({ kind: 'item', id: item.id, name: item.name, price: item.price }); setOk(true) }}>
                Adicionar ao pedido
              </button>
            )}
            <p role="status" className="mt-3 min-h-[1.5rem] font-bold">
              {ok && <>Adicionado! <Link to={href('/carrinho')} className="text-laranja underline">Ver meu pedido</Link></>}
            </p>
          </div>
        </main>
      )
    }}</ComCatalogo>
  )
}
