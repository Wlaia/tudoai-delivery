import { Route, Routes } from 'react-router-dom'
import { Layout } from './Layout'
import { Home } from '@/features/home/Home'
import { Catalogo } from '@/features/catalog/Catalogo'
import { ItemDetalhe } from '@/features/catalog/ItemDetalhe'
import { Pacotes } from '@/features/catalog/Pacotes'
import { Carrinho } from '@/features/cart/Carrinho'
import { Pedido } from '@/features/booking/Pedido'
import { CartProvider } from '@/features/cart/CartContext'
import { CatalogProvider } from '@/features/catalog/CatalogContext'

export const App = () => (
  <CatalogProvider>
    <CartProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          <Route path="/catalogo" element={<Catalogo />} />
          <Route path="/item/:id" element={<ItemDetalhe />} />
          <Route path="/pacotes" element={<Pacotes />} />
          <Route path="/carrinho" element={<Carrinho />} />
          <Route path="/pedido/:token" element={<Pedido />} />
          <Route path="*" element={<p className="px-5 py-16 text-center font-bold">Página não encontrada.</p>} />
        </Route>
      </Routes>
    </CartProvider>
  </CatalogProvider>
)
