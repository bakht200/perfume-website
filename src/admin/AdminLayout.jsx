import { useCallback, useEffect, useState } from 'react'
import { Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import Icon from '../components/ui/Icon'
import Logo from '../components/ui/Logo'
import { useAsync } from '../lib/useAsync'
import { useLockScroll } from '../lib/useLockScroll'
import { useEscape } from '../lib/useEscape'
import { features } from '../lib/features'
import { getAdminCounts } from '../services/adminService'
import { useAuth } from '../context/AuthContext'
import './admin.css'

const nav = [
  { to: '/admin', end: true, icon: 'grid', label: 'Dashboard' },
  { to: '/admin/orders', icon: 'bag', label: 'Orders', badge: 'orders' },
  features.custom && { to: '/admin/requests', icon: 'drop', label: 'Custom requests', badge: 'requests' },
  { to: '/admin/products', icon: 'box', label: 'Products' },
  { to: '/admin/reports', icon: 'sparkle', label: 'Reports' },
  { to: '/admin/settings', icon: 'settings', label: 'Settings' },
].filter(Boolean)

export default function AdminLayout() {
  const { loading: authLoading, user, isAdmin, signOut } = useAuth()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [toast, setToast] = useState(null)
  const counts = useAsync(() => (isAdmin ? getAdminCounts() : Promise.resolve(null)), [pathname, isAdmin])
  const close = useCallback(() => setOpen(false), [])
  useLockScroll(open)
  useEscape(open, close)

  useEffect(() => {
    setOpen(false)
    window.scrollTo(0, 0)
  }, [pathname])

  // Once signed in, fetch the other admin screens in the background so switching pages is instant.
  useEffect(() => {
    if (!isAdmin) return undefined
    const warm = () => ['Orders', 'OrderDetail', 'Products', 'ProductForm', 'Reports', 'Receipts', 'Settings', 'Dashboard'].forEach((p) => import(`./pages/${p}.jsx`).catch(() => {}))
    const id = 'requestIdleCallback' in window ? window.requestIdleCallback(warm) : setTimeout(warm, 1500)
    return () => ('cancelIdleCallback' in window ? window.cancelIdleCallback(id) : clearTimeout(id))
  }, [isAdmin])

  useEffect(() => {
    if (!toast) return undefined
    const t = setTimeout(() => setToast(null), 3200)
    return () => clearTimeout(t)
  }, [toast])

  if (authLoading) return <div className="a-login"><p className="muted">Loading…</p></div>
  if (!user) return <Navigate to="/admin/login" replace />
  if (!isAdmin) {
    return (
      <div className="a-login">
        <div className="a-login__card form">
          <h1>No admin access</h1>
          <p className="muted">This account is not an admin. Ask the store owner to grant access.</p>
          <button className="btn" type="button" onClick={async () => { await signOut(); navigate('/admin/login') }}>Sign out</button>
        </div>
      </div>
    )
  }

  const showToast = (message, type = 'ok') => setToast({ message, type, id: Date.now() })
  const logout = async () => {
    await signOut()
    navigate('/admin/login')
  }

  return (
    <div className="admin">
      <aside className={`a-side ${open ? 'is-open' : ''}`} aria-label="Admin navigation">
        <div className="a-side__top">
          <Logo variant="light" size="sm" />
          <span className="a-side__role">Admin</span>
          <button type="button" className="a-iconbtn a-side__close" onClick={close} aria-label="Close menu"><Icon name="close" size={20} /></button>
        </div>
        <nav>
          {nav.map((n) => {
            const count = n.badge ? counts.data?.[n.badge] : 0
            return (
              <NavLink key={n.to} to={n.to} end={n.end} className="a-nav">
                <Icon name={n.icon} size={19} strokeWidth={1.4} />
                <span>{n.label}</span>
                {count > 0 && <b className="a-nav__badge">{count}</b>}
              </NavLink>
            )
          })}
        </nav>
        <div className="a-side__foot">
          <NavLink to="/" className="a-nav"><Icon name="external" size={19} strokeWidth={1.4} /><span>View storefront</span></NavLink>
          <button type="button" className="a-nav" onClick={logout}><Icon name="logout" size={19} strokeWidth={1.4} /><span>Sign out</span></button>
          <p className="a-side__user">{user.email}</p>
        </div>
      </aside>
      {open && <button type="button" className="a-scrim" aria-label="Close menu" onClick={close} />}

      <div className="a-main">
        <div className="a-topbar">
          <button type="button" className="a-iconbtn" onClick={() => setOpen(true)} aria-label="Open menu"><Icon name="menu" size={22} /></button>
          <Logo size="sm" />
          <span className="a-side__role a-side__role--dark">Admin</span>
        </div>
        <main className="a-content" key={pathname}>
          <Outlet context={{ showToast }} />
        </main>
      </div>

      {toast && <div key={toast.id} className={`a-toast a-toast--${toast.type}`} role="status"><Icon name={toast.type === 'error' ? 'close' : 'check'} size={16} /> {toast.message}</div>}
    </div>
  )
}
