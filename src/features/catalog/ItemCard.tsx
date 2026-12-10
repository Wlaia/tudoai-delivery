import { Link } from 'react-router-dom'
import { Foto } from '@/components/Foto'
import { brl } from '@/lib/format'
import type { Item } from '@/types'

export const ItemCard = ({ item, i = 0 }: { item: Item; i?: number }) => (
  <Link to={`/item/${item.id}`} className="card-festa block">
    <Foto path={item.photos[0]} alt={item.name} seed={i} className="aspect-[4/3] w-full" />
    <div className="p-4">
      <h3 className="text-lg font-extrabold leading-tight">{item.name}</h3>
      <p className="mt-1 text-sm text-tinta/70">{item.short_description}</p>
      <p className="mt-2 font-bold text-laranja">{item.price_from && <span className="text-sm font-semibold text-tinta/70">a partir de </span>}{brl(item.price)}{item.price_mode === 'por_pessoa' && <span className="text-sm font-semibold text-tinta/70"> por pessoa</span>}</p>
    </div>
  </Link>
)
