import { Suspense, useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Header from './Header'
import Footer from './Footer'
import CartDrawer from './CartDrawer'

export default function Layout() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <>
      <a href="#main" className="skip-link">Skip to content</a>
      <Header />
      <main id="main"><div key={pathname} className="page-transition"><Suspense fallback={<div className="page-loading" aria-busy="true" />}><Outlet /></Suspense></div></main>
      <Footer />
      <CartDrawer />
    </>
  )
}
