import { Link } from 'react-router-dom'

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container footer__grid">
        <div>
          <Link to="/" className="logo logo--light">Shah <em>Legacy</em></Link>
          <p className="muted-light">Crafted fragrances inspired by heritage, made for today.</p>
        </div>
        <div>
          <h4>Shop</h4>
          <Link to="/shop">All perfumes</Link>
          <Link to="/shop?category=women">Women</Link>
          <Link to="/shop?category=men">Men</Link>
          <Link to="/scents">Scent families</Link>
        </div>
        <div>
          <h4>Company</h4>
          <Link to="/about">Our story</Link>
          <Link to="/contact">Contact</Link>
        </div>
        <div>
          <h4>Account</h4>
          <Link to="/account">My account</Link>
          <Link to="/wishlist">Wishlist</Link>
          <Link to="/bag">Bag</Link>
        </div>
      </div>
      <div className="container footer__bottom">© 2026 Shah Legacy. All rights reserved.</div>
    </footer>
  )
}
