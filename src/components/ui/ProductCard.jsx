import { Link } from 'react-router-dom'
import SmartImage from './SmartImage'
import { useCart } from '../../context/CartContext'
import { useWishlist } from '../../context/WishlistContext'
import { formatPrice } from '../../lib/useAsync'

export default function ProductCard({ product }) {
  const { addItem } = useCart()
  const wishlist = useWishlist()
  const liked = wishlist.has(product.id)

  return (
    <article className="product-card">
      <div className="product-card__media">
        <Link to={`/product/${product.slug}`}>
          <SmartImage src={product.image} alt={product.name} />
        </Link>
        {product.badge && <span className="badge">{product.badge}</span>}
        <button
          className={`icon-btn product-card__heart ${liked ? 'is-active' : ''}`}
          onClick={() => wishlist.toggle(product.id)}
          aria-label={liked ? 'Remove from wishlist' : 'Add to wishlist'}
        >
          {liked ? '♥' : '♡'}
        </button>
      </div>
      <div className="product-card__body">
        <p className="muted small">{product.notes.slice(0, 2).join(' · ')}</p>
        <h3><Link to={`/product/${product.slug}`}>{product.name}</Link></h3>
        <div className="product-card__row">
          <span className="price">{formatPrice(product.price)}</span>
          <button className="btn btn--small" onClick={() => addItem(product)}>Add to bag</button>
        </div>
      </div>
    </article>
  )
}
