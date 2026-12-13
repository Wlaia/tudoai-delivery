import { Route, Routes } from 'react-router-dom'
import { Layout } from './Layout'
import { Home } from '@/features/home/Home'
import { PortalHome } from '@/features/home/PortalHome'
import { Catalogo } from '@/features/catalog/Catalogo'
import { ItemDetalhe } from '@/features/catalog/ItemDetalhe'
import { Pacotes } from '@/features/catalog/Pacotes'
import { Carrinho } from '@/features/cart/Carrinho'
import { Pedido } from '@/features/booking/Pedido'
import { MeusPedidos } from '@/features/customer/MeusPedidos'
import { CustomerProvider } from '@/features/customer/CustomerContext'
import { CartProvider } from '@/features/cart/CartContext'
import { AuthProvider } from '@/features/admin/AuthContext'
import { AdminLayout } from '@/features/admin/AdminLayout'
import { Inicio } from '@/features/admin/Inicio'
import { Pedidos } from '@/features/admin/Pedidos'
import { PedidoAdmin } from '@/features/admin/PedidoAdmin'
import { Agenda } from '@/features/admin/Agenda'
import { Categorias } from '@/features/admin/Categorias'
import { CatalogoAdmin } from '@/features/admin/CatalogoAdmin'
import { Lembretes } from '@/features/admin/Lembretes'
import { Depoimentos } from '@/features/admin/Depoimentos'
import { Galeria } from '@/features/admin/Galeria'
import { PacotesAdmin } from '@/features/admin/PacotesAdmin'
import { Clientes } from '@/features/admin/Clientes'
import { Pdv } from '@/features/admin/Pdv'
import { Setores } from '@/features/admin/Setores'
import { Taxas } from '@/features/admin/Taxas'
import { Motoboys } from '@/features/admin/Motoboys'
import { Cupons } from '@/features/admin/Cupons'
import { Mais } from '@/features/admin/Mais'
import { Financeiro } from '@/features/admin/Financeiro'
import { Config } from '@/features/admin/Config'
import { CatalogProvider } from '@/features/catalog/CatalogContext'
import { StoreProvider, useStore } from '@/features/store/StoreContext'

const IndexPage = () => {
  const { isPortalRoot } = useStore()
  return isPortalRoot ? <PortalHome /> : <Home />
}

const storeRoutes = (prefix = '') => (
  <>
    <Route path={prefix || '/'} element={<Layout />}>
      <Route index element={<IndexPage />} />
      <Route path="catalogo" element={<Catalogo />} />
      <Route path="item/:id" element={<ItemDetalhe />} />
      <Route path="pacotes" element={<Pacotes />} />
      <Route path="carrinho" element={<Carrinho />} />
      <Route path="meus-pedidos" element={<MeusPedidos />} />
      <Route path="pedido/:token" element={<Pedido />} />
      <Route path="*" element={<p className="px-5 py-16 text-center font-bold">Página não encontrada.</p>} />
    </Route>
    <Route path={`${prefix}/admin`} element={<AdminLayout />}>
      <Route index element={<Inicio />} />
      <Route path="pedidos" element={<Pedidos />} />
      <Route path="pedidos/:id" element={<PedidoAdmin />} />
      <Route path="agenda" element={<Agenda />} />
      <Route path="catalogo" element={<CatalogoAdmin />} />
      <Route path="categorias" element={<Categorias />} />
      <Route path="mais" element={<Mais />} />
      <Route path="financeiro" element={<Financeiro />} />
      <Route path="config" element={<Config />} />
      <Route path="config/:secao" element={<Config />} />
      <Route path="lembretes" element={<Lembretes />} />
      <Route path="depoimentos" element={<Depoimentos />} />
      <Route path="galeria" element={<Galeria />} />
      <Route path="pacotes" element={<PacotesAdmin />} />
      <Route path="clientes" element={<Clientes />} />
      <Route path="pdv" element={<Pdv />} />
      <Route path="setores" element={<Setores />} />
      <Route path="taxas" element={<Taxas />} />
      <Route path="motoboys" element={<Motoboys />} />
      <Route path="cupons" element={<Cupons />} />
    </Route>
  </>
)

export const App = () => (
  <StoreProvider>
    <AuthProvider>
      <CustomerProvider>
        <CatalogProvider>
          <CartProvider>
            <Routes>
              {storeRoutes()}
              {storeRoutes('/l/:slug')}
            </Routes>
          </CartProvider>
        </CatalogProvider>
      </CustomerProvider>
    </AuthProvider>
  </StoreProvider>
)
