import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useCart } from '../../context/CartContext'
import { useWishlist } from '../../context/WishlistContext'
import { useLockScroll } from '../../lib/useLockScroll'
import { useEscape } from '../../lib/useEscape'
import { features } from '../../lib/features'
import Icon from '../ui/Icon'
import Logo from '../ui/Logo'
import { formatPrice } from '../../lib/useAsync'
import { FREE_SHIPPING_AT } from '../../lib/shop'

const links = [
  { to: '/shop', label: 'Shop', match: (p, s) => p === '/shop' && !/category=(women|men)/.test(s) },
  { to: '/shop?category=women', label: 'Women', match: (p, s) => p === '/shop' && s.includes('category=women') },
  { to: '/shop?category=men', label: 'Men', match: (p, s) => p === '/shop' && s.includes('category=men') },
  { to: '/scents', label: 'Scents', match: (p) => p === '/scents' },
  features.custom && { to: '/custom', label: 'Create your own', match: (p) => p === '/custom', tag: 'New' },
].filter(Boolean)

const extraLinks = [
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
]

const messages = [
  `Complimentary shipping on orders over ${formatPrice(FREE_SHIPPING_AT)}`,
  'Authentic fragrances · Crafted in small batches',
  'Complimentary gift wrapping on every order',
]

const popular = ['Oud', 'Rose', 'Musk', 'Jasmine', 'Amber']

function Announcement() {
  const [i, setI] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setI((v) => (v + 1) % messages.length), 4500)
    return () => clearInterval(t)
  }, [])
  return (
    <div className="announce" role="status">
      <p key={i}>{messages[i]}</p>
    </div>
  )
}

export default function Header() {
  const { count, openDrawer } = useCart()
  const wishlist = useWishlist()
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [q, setQ] = useState('')
  const searchRef = useRef(null)

  const closeAll = useCallback(() => { setMenuOpen(false); setSearchOpen(false) }, [])
  useLockScroll(menuOpen)
  useEscape(menuOpen || searchOpen, closeAll)
  useEffect(() => { closeAll() }, [pathname, search, closeAll])
  useEffect(() => { if (searchOpen) searchRef.current?.focus() }, [searchOpen])
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const runSearch = (term) => {
    const value = (term ?? q).trim()
    if (!value) return
    navigate(`/search?q=${encodeURIComponent(value)}`)
    setQ('')
    closeAll()
  }
  const onSubmit = (e) => { e.preventDefault(); runSearch() }

  return (
    <>
      <Announcement />
      <header className={`header ${scrolled ? 'is-scrolled' : ''}`}>
        <div className="container header__bar">
          <div className="header__left">
            <button type="button" className="icon-btn header__burger" onClick={() => setMenuOpen(true)} aria-label="Open menu" aria-expanded={menuOpen}>
              <Icon name="menu" size={24} />
            </button>
            <nav className="header__nav" aria-label="Main">
              {links.map((l) => (
                <Link key={l.to} to={l.to} className={l.match(pathname, search) ? 'active' : ''}>{l.label}{l.tag && <sup>{l.tag}</sup>}</Link>
              ))}
            </nav>
          </div>

          <div className="header__logo"><Logo /></div>

          <div className="header__actions">
            <button type="button" className="icon-btn" onClick={() => setSearchOpen((v) => !v)} aria-label="Search" aria-expanded={searchOpen}>
              <Icon name={searchOpen ? 'close' : 'search'} size={21} />
            </button>
            <Link to="/account" className="icon-btn header__account" aria-label="Account"><Icon name="user" size={21} /></Link>
            <Link to="/wishlist" className="icon-btn header__wish" aria-label={`Wishlist, ${wishlist.ids.length} items`}>
              <Icon name="heart" size={21} />
              {wishlist.ids.length > 0 && <span className="count-badge">{wishlist.ids.length}</span>}
            </Link>
            <button type="button" className="icon-btn" onClick={openDrawer} aria-label={`Open bag, ${count} items`}>
              <Icon name="bag" size={21} />
              {count > 0 && <span key={count} className="count-badge count-badge--bump">{count}</span>}
            </button>
          </div>
        </div>

        <div className={`searchbar ${searchOpen ? 'is-open' : ''}`} aria-hidden={!searchOpen}>
          <div className="container">
            <form onSubmit={onSubmit} className="searchbar__form" role="search">
              <Icon name="search" size={20} />
              <input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search perfumes, notes, scents…" aria-label="Search" tabIndex={searchOpen ? 0 : -1} />
              <button type="submit" className="btn btn--small" tabIndex={searchOpen ? 0 : -1}>Search</button>
            </form>
            <div className="searchbar__popular">
              <span>Popular:</span>
              {popular.map((p) => <button key={p} type="button" tabIndex={searchOpen ? 0 : -1} onClick={() => runSearch(p)}>{p}</button>)}
            </div>
          </div>
        </div>
      </header>

      <div className={`drawer-root ${menuOpen ? 'is-open' : ''}`} aria-hidden={!menuOpen}>
        <div className="drawer-overlay" onClick={() => setMenuOpen(false)} />
        <aside className="drawer drawer--left" role="dialog" aria-modal="true" aria-label="Menu" inert={!menuOpen}>
          <header className="drawer__head">
            <Logo size="sm" onClick={() => setMenuOpen(false)} />
            <button type="button" className="icon-btn" onClick={() => setMenuOpen(false)} aria-label="Close menu"><Icon name="close" size={22} /></button>
          </header>
          <form className="drawer__search" onSubmit={onSubmit}>
            <Icon name="search" size={18} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search perfumes…" aria-label="Search" tabIndex={menuOpen ? 0 : -1} />
          </form>
          <nav className="drawer__nav" aria-label="Mobile">
            {links.map((l, i) => (
              <Link key={l.to} to={l.to} className={l.match(pathname, search) ? 'active' : ''} style={{ '--i': i }}>{l.label}{l.tag && <sup>{l.tag}</sup>}</Link>
            ))}
            {extraLinks.map((l, i) => (
              <Link key={l.to} to={l.to} className={pathname === l.to ? 'active' : ''} style={{ '--i': links.length + i }}>{l.label}</Link>
            ))}
          </nav>
          <div className="drawer__secondary">
            <Link to="/account"><Icon name="user" size={18} /> Account</Link>
            <Link to="/wishlist"><Icon name="heart" size={18} /> Wishlist {wishlist.ids.length > 0 && `(${wishlist.ids.length})`}</Link>
          </div>
        </aside>
      </div>
    </>
  )
}
