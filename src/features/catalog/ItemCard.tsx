import { Link } from 'react-router-dom'
import { Foto } from '@/components/Foto'
import { brl } from '@/lib/format'
import { chaveLinha } from '@/lib/opcoes'
import { useStore } from '@/features/store/StoreContext'
import { useCart } from '../cart/CartContext'
import type { Item } from '@/types'

export const ItemCard = ({ item, i = 0 }: { item: Item; i?: number }) => {
  const { lines, add, setQty, remove } = useCart()
  const { href } = useStore()
  const temRegras = (item.price_mode != null && item.price_mode !== 'fixo') || (item.choice_groups?.some((g) => g.min > 0) ?? false)
  const chave = chaveLinha('item', item.id, undefined)
  const qtd = lines.find((l) => l.key === chave)?.qty ?? 0
  const adicionar = () => add({ kind: 'item', id: item.id, name: item.name, price: item.price }, item.min_qty ?? 1)

  return (
    <article className="card-festa flex h-full flex-col overflow-hidden">
      <div className="flex flex-1 flex-row-reverse items-stretch gap-3 p-3 sm:flex-col sm:gap-0 sm:p-0">
        <Link to={href(`/item/${item.id}`)} className="relative shrink-0 sm:block">
          <Foto
            path={item.photos[0]}
            alt={item.name}
            seed={i}
            className="h-24 w-24 rounded-xl object-cover sm:aspect-[4/3] sm:h-auto sm:w-full sm:rounded-none"
          />
          {item.featured && (
            <span className="selo-destaque absolute left-1.5 top-1.5 sm:left-3 sm:top-3">
              Destaque
            </span>
          )}
        </Link>

        <div className="flex min-w-0 flex-1 flex-col justify-between sm:p-4">
          <Link to={href(`/item/${item.id}`)} className="block">
            <h3 className="text-base font-extrabold leading-snug sm:text-lg">{item.name}</h3>
            {item.short_description && (
              <p className="mt-1 line-clamp-2 text-xs text-suave sm:text-sm">{item.short_description}</p>
            )}
          </Link>

          <div className="mt-3 flex items-center justify-between gap-2 sm:mt-4">
            <p className="text-sm font-extrabold text-laranja sm:text-base">
              {item.old_price != null && item.old_price > item.price && (
                <span className="mr-1.5 text-xs font-semibold text-suave line-through sm:text-sm">
                  {brl(item.old_price)}
                </span>
              )}
              {item.price_from && <span className="text-xs font-semibold text-suave">a partir de </span>}
              {brl(item.price)}
              {item.price_mode === 'por_pessoa' && <span className="text-xs font-semibold text-suave"> /pessoa</span>}
            </p>
            {temRegras ? (
              <Link to={href(`/item/${item.id}`)} className="btn min-h-[36px] shrink-0 px-3.5 text-xs sm:min-h-[40px] sm:px-4 sm:text-sm">
                Opções
              </Link>
            ) : qtd > 0 ? (
              <div className="stepper" role="group" aria-label={`Quantidade de ${item.name}`}>
                <button type="button" aria-label="Diminuir quantidade" onClick={() => (qtd > 1 ? setQty(chave, qtd - 1) : remove(chave))}>−</button>
                <span className="px-1 text-sm font-bold" aria-live="polite">{qtd}</span>
                <button type="button" aria-label="Aumentar quantidade" onClick={() => setQty(chave, qtd + 1)}>+</button>
              </div>
            ) : (
              <button type="button" className="btn min-h-[36px] shrink-0 px-3.5 text-xs sm:min-h-[40px] sm:px-4 sm:text-sm" onClick={adicionar}>
                Adicionar
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  )
}
