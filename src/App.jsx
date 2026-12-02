import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import Layout from './components/layout/Layout'
import Home from './pages/Home'
import Shop from './pages/Shop'
import ProductDetail from './pages/ProductDetail'
import Scents from './pages/Scents'
import Bag from './pages/Bag'
import Checkout from './pages/Checkout'
import OrderConfirmation from './pages/OrderConfirmation'
import Wishlist from './pages/Wishlist'
import Search from './pages/Search'
import TrackOrder from './pages/TrackOrder'
import SignIn from './pages/SignIn'
import Account from './pages/Account'
import About from './pages/About'
import Contact from './pages/Contact'
import NotFound from './pages/NotFound'
import { features } from './lib/features'

const Custom = lazy(() => import('./pages/Custom'))

// The admin panel is code-split so storefront visitors never download it.
const AdminLayout = lazy(() => import('./admin/AdminLayout'))
const AdminLogin = lazy(() => import('./admin/pages/Login'))
const Dashboard = lazy(() => import('./admin/pages/Dashboard'))
const AdminProducts = lazy(() => import('./admin/pages/Products'))
const ProductForm = lazy(() => import('./admin/pages/ProductForm'))
const AdminOrders = lazy(() => import('./admin/pages/Orders'))
const OrderDetail = lazy(() => import('./admin/pages/OrderDetail'))
const AdminRequests = lazy(() => import('./admin/pages/Requests'))
const RequestDetail = lazy(() => import('./admin/pages/RequestDetail'))
const AdminSettings = lazy(() => import('./admin/pages/Settings'))
const AdminReceipts = lazy(() => import('./admin/pages/Receipts'))
const AdminReports = lazy(() => import('./admin/pages/Reports'))

export default function App() {
  return (
    <Suspense fallback={<div className="admin-boot" aria-busy="true" />}>
    <Routes>
      <Route path="admin/login" element={<AdminLogin />} />
      <Route path="admin" element={<AdminLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="products" element={<AdminProducts />} />
        <Route path="products/new" element={<ProductForm />} />
        <Route path="products/:id" element={<ProductForm />} />
        <Route path="orders" element={<AdminOrders />} />
        <Route path="orders/:id" element={<OrderDetail />} />
        <Route path="receipts" element={<AdminReceipts />} />
        <Route path="reports" element={<AdminReports />} />
        {features.custom && <Route path="requests" element={<AdminRequests />} />}
        {features.custom && <Route path="requests/:id" element={<RequestDetail />} />}
        <Route path="settings" element={<AdminSettings />} />
      </Route>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="shop" element={<Shop />} />
        <Route path="product/:slug" element={<ProductDetail />} />
        <Route path="scents" element={<Scents />} />
        {features.custom && <Route path="custom" element={<Custom />} />}
        <Route path="bag" element={<Bag />} />
        <Route path="checkout" element={<Checkout />} />
        <Route path="order-confirmation" element={<OrderConfirmation />} />
        <Route path="wishlist" element={<Wishlist />} />
        <Route path="search" element={<Search />} />
        <Route path="sign-in" element={<SignIn />} />
        <Route path="account" element={<Account />} />
        <Route path="track-order" element={<TrackOrder />} />
        <Route path="about" element={<About />} />
        <Route path="contact" element={<Contact />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
    </Suspense>
  )
}
