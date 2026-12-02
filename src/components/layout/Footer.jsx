import { Link } from 'react-router-dom'
import Logo from '../ui/Logo'
import Icon from '../ui/Icon'
import { features } from '../../lib/features'

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container footer__grid">
        <div className="footer__brand">
          <Logo variant="light" size="lg" />
          <p className="muted-light">Crafted fragrances inspired by heritage, made for today. Rare ingredients, small batches, a legacy in every bottle.</p>
          <div className="footer__social" aria-label="Social media">
            <a href="https://instagram.com" target="_blank" rel="noreferrer">Instagram</a>
            <a href="https://facebook.com" target="_blank" rel="noreferrer">Facebook</a>
            <a href="https://tiktok.com" target="_blank" rel="noreferrer">TikTok</a>
          </div>
        </div>
        <div>
          <h4>Shop</h4>
          <Link to="/shop">All perfumes</Link>
          <Link to="/shop?category=women">Women</Link>
          <Link to="/shop?category=men">Men</Link>
          <Link to="/shop?category=unisex">Unisex</Link>
          <Link to="/scents">Scent families</Link>
          {features.custom && <Link to="/custom">Create your own</Link>}
        </div>
        <div>
          <h4>Company</h4>
          <Link to="/about">Our story</Link>
          <Link to="/contact">Contact us</Link>
          {features.custom && <Link to="/custom?mode=request">Request a perfume</Link>}
          <Link to="/admin">Admin</Link>
        </div>
        <div>
          <h4>Account</h4>
          <Link to="/account">My account</Link>
          <Link to="/sign-in">Sign in</Link>
          <Link to="/wishlist">Wishlist</Link>
          <Link to="/bag">Bag</Link>
        </div>
        <div className="footer__contact">
          <h4>Visit &amp; call</h4>
          <p><Icon name="mail" size={16} /> hello@shahlegacy.com</p>
          <p><Icon name="phone" size={16} /> +00 000 0000000</p>
          <p><Icon name="pin" size={16} /> Your store address here</p>
        </div>
      </div>
      <div className="container footer__bottom">
        <span>© 2026 SHAHS LEGACY Fragrances. All rights reserved.</span>
        <span>Authentic · Cruelty-free · Made with care</span>
      </div>
    </footer>
  )
}
