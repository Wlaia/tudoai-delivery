import { Link } from 'react-router-dom'
import { Foto } from '@/components/Foto'
import { brl } from '@/lib/format'
import { chaveLinha } from '@/lib/opcoes'
import { useCart } from '../cart/CartContext'
import type { Item } from '@/types'

export const ItemCard = ({ item, i = 0 }: { item: Item; i?: number }) => {
  const { lines, add, setQty, remove } = useCart()
  const temRegras = (item.price_mode != null && item.price_mode !== 'fixo') || (item.choice_groups?.some((g) => g.min > 0) ?? false)
  const chave = chaveLinha('item', item.id, undefined)
  const qtd = lines.find((l) => l.key === chave)?.qty ?? 0
  const adicionar = () => add({ kind: 'item', id: item.id, name: item.name, price: item.price }, item.min_qty ?? 1)

  return (
    <article className="card-festa flex h-full flex-col overflow-hidden">
      <Link to={`/item/${item.id}`} className="block">
        <div className="relative">
          <Foto path={item.photos[0]} alt={item.name} seed={i} className="aspect-[4/3] w-full" />
          {item.featured && <span className="absolute left-3 top-3 rounded-full bg-amarelo px-3 py-1 text-xs font-black uppercase tracking-wide text-[#16130f]">Destaque</span>}
        </div>
        <div className="p-4 pb-2">
          <h3 className="text-lg font-extrabold leading-tight">{item.name}</h3>
          <p className="mt-1 text-sm text-suave">{item.short_description}</p>
        </div>
      </Link>
      <div className="mt-auto flex items-center justify-between gap-3 p-4 pt-2">
        <p className="font-bold text-laranja">
          {item.old_price != null && item.old_price > item.price && <span className="mr-2 text-sm font-semibold text-suave line-through">{brl(item.old_price)}</span>}
          {item.price_from && <span className="text-sm font-semibold text-suave">a partir de </span>}{brl(item.price)}{item.price_mode === 'por_pessoa' && <span className="text-sm font-semibold text-suave"> por pessoa</span>}
        </p>
        {temRegras ? (
          <Link to={`/item/${item.id}`} className="btn shrink-0">Ver opções</Link>
        ) : qtd > 0 ? (
          <div className="stepper" role="group" aria-label={`Quantidade de ${item.name}`}>
            <button type="button" aria-label="Diminuir quantidade" onClick={() => (qtd > 1 ? setQty(chave, qtd - 1) : remove(chave))}>−</button>
            <span aria-live="polite">{qtd}</span>
            <button type="button" aria-label="Aumentar quantidade" onClick={() => setQty(chave, qtd + 1)}>+</button>
          </div>
        ) : (
          <button type="button" className="btn shrink-0" onClick={adicionar}>Adicionar</button>
        )}
      </div>
    </article>
  )
}
