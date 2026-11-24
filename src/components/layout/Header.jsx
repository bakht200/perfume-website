import { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useCart } from '../../context/CartContext'
import { useWishlist } from '../../context/WishlistContext'

const links = [
  { to: '/shop', label: 'Shop' },
  { to: '/scents', label: 'Scents' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
]

export default function Header() {
  const { count } = useCart()
  const wishlist = useWishlist()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')

  const onSearch = (e) => {
    e.preventDefault()
    if (q.trim()) navigate(`/search?q=${encodeURIComponent(q.trim())}`)
    setOpen(false)
  }

  return (
    <header className="header">
      <div className="announce">Complimentary shipping on orders over $100</div>
      <div className="container header__bar">
        <button className="icon-btn header__burger" onClick={() => setOpen(!open)} aria-label="Menu">☰</button>
        <Link to="/" className="logo">Shah <em>Legacy</em></Link>
        <nav className={`header__nav ${open ? 'is-open' : ''}`}>
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} onClick={() => setOpen(false)}>{l.label}</NavLink>
          ))}
        </nav>
        <form className="header__search" onSubmit={onSearch}>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search perfumes…" aria-label="Search" />
        </form>
        <div className="header__actions">
          <Link to="/account" aria-label="Account">Account</Link>
          <Link to="/wishlist" aria-label="Wishlist">♡ {wishlist.ids.length > 0 && <sup>{wishlist.ids.length}</sup>}</Link>
          <Link to="/bag" aria-label="Bag">Bag ({count})</Link>
        </div>
      </div>
    </header>
  )
}
