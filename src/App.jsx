import { Component, lazy as reactLazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import Layout from './components/layout/Layout'
import Home from './pages/Home'
import Shop from './pages/Shop'
import ProductDetail from './pages/ProductDetail'
import NotFound from './pages/NotFound'
import { features } from './lib/features'

// After a new deploy the old code-split files are gone. If one fails to load, reload once to get the new version.
const RELOAD_KEY = 'sl-chunk-reload-at'
const lazy = (load) =>
  reactLazy(() =>
    load().catch((err) => {
      const last = Number(sessionStorage.getItem(RELOAD_KEY) || 0)
      if (Date.now() - last > 15000) {
        sessionStorage.setItem(RELOAD_KEY, String(Date.now()))
        window.location.reload()
        return new Promise(() => {}) // keep showing the loader while the page reloads
      }
      throw err
    }),
  )

// Shown instead of a blank screen if a page still cannot load (e.g. offline).
class PageErrorBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="page-error" role="alert">
        <h1>Something went wrong loading this page</h1>
        <p>Please check your connection and try again.</p>
        <button type="button" className="btn" onClick={() => window.location.reload()}>Reload</button>
      </div>
    )
  }
}

// Less-visited storefront pages load on demand (and are fetched in the background after the first page shows).
const STOREFRONT_PAGES = {
  Scents: () => import('./pages/Scents'),
  Bag: () => import('./pages/Bag'),
  Checkout: () => import('./pages/Checkout'),
  OrderConfirmation: () => import('./pages/OrderConfirmation'),
  Wishlist: () => import('./pages/Wishlist'),
  Search: () => import('./pages/Search'),
  TrackOrder: () => import('./pages/TrackOrder'),
  SignIn: () => import('./pages/SignIn'),
  Account: () => import('./pages/Account'),
  About: () => import('./pages/About'),
  Contact: () => import('./pages/Contact'),
}
const Scents = lazy(STOREFRONT_PAGES.Scents)
const Bag = lazy(STOREFRONT_PAGES.Bag)
const Checkout = lazy(STOREFRONT_PAGES.Checkout)
const OrderConfirmation = lazy(STOREFRONT_PAGES.OrderConfirmation)
const Wishlist = lazy(STOREFRONT_PAGES.Wishlist)
const Search = lazy(STOREFRONT_PAGES.Search)
const TrackOrder = lazy(STOREFRONT_PAGES.TrackOrder)
const SignIn = lazy(STOREFRONT_PAGES.SignIn)
const Account = lazy(STOREFRONT_PAGES.Account)
const About = lazy(STOREFRONT_PAGES.About)
const Contact = lazy(STOREFRONT_PAGES.Contact)

export function prefetchStorefront() {
  Object.values(STOREFRONT_PAGES).forEach((load) => load().catch(() => {}))
}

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
    <PageErrorBoundary>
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
    </PageErrorBoundary>
  )
}
