import { useCallback, useEffect, useState } from 'react'
import { Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import Icon from '../components/ui/Icon'
import Logo from '../components/ui/Logo'
import { useAsync } from '../lib/useAsync'
import { useLockScroll } from '../lib/useLockScroll'
import { useEscape } from '../lib/useEscape'
import { adminLogout, getAdminCounts, getAdminSession } from '../services/adminService'
import './admin.css'

const nav = [
  { to: '/admin', end: true, icon: 'grid', label: 'Dashboard' },
  { to: '/admin/orders', icon: 'bag', label: 'Orders', badge: 'orders' },
  { to: '/admin/requests', icon: 'drop', label: 'Custom requests', badge: 'requests' },
  { to: '/admin/products', icon: 'box', label: 'Products' },
  { to: '/admin/settings', icon: 'settings', label: 'Settings' },
]

export default function AdminLayout() {
  const session = getAdminSession()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [toast, setToast] = useState(null)
  const counts = useAsync(() => getAdminCounts(), [pathname])
  const close = useCallback(() => setOpen(false), [])
  useLockScroll(open)
  useEscape(open, close)

  useEffect(() => {
    setOpen(false)
    window.scrollTo(0, 0)
  }, [pathname])

  useEffect(() => {
    if (!toast) return undefined
    const t = setTimeout(() => setToast(null), 3200)
    return () => clearTimeout(t)
  }, [toast])

  if (!session) return <Navigate to="/admin/login" replace />

  const showToast = (message, type = 'ok') => setToast({ message, type, id: Date.now() })
  const logout = () => {
    adminLogout()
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
          <p className="a-side__user">{session.email}</p>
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
