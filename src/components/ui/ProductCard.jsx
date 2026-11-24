import { Link } from 'react-router-dom'
import SmartImage from './SmartImage'
import Icon from './Icon'
import Stars from './Stars'
import { useCart } from '../../context/CartContext'
import { useWishlist } from '../../context/WishlistContext'
import { formatPrice } from '../../lib/useAsync'

export default function ProductCard({ product }) {
  const { addItem } = useCart()
  const soldOut = product.stock === 0
  const wishlist = useWishlist()
  const liked = wishlist.has(product.id)

  return (
    <article className="pc">
      <div className="pc__media">
        <Link to={`/product/${product.slug}`} aria-label={product.name}>
          <SmartImage src={product.image} alt={product.name} ratio="3 / 4" />
        </Link>
        {soldOut ? <span className="badge badge--out">Sold out</span> : product.badge && <span className="badge">{product.badge}</span>}
        <button
          type="button"
          className={`pc__heart ${liked ? 'is-active' : ''}`}
          onClick={() => wishlist.toggle(product.id)}
          aria-label={liked ? 'Remove from wishlist' : 'Add to wishlist'}
          aria-pressed={liked}
        >
          <Icon name="heart" size={18} filled={liked} />
        </button>
        <button type="button" className="pc__quick btn btn--light" onClick={() => addItem(product)} disabled={soldOut}>
          <Icon name="bag" size={16} /> {soldOut ? 'Sold out' : 'Add to bag'}
        </button>
      </div>
      <div className="pc__body">
        <p className="pc__notes">{product.notes.slice(0, 2).join(' · ')}</p>
        <h3 className="pc__name"><Link to={`/product/${product.slug}`}>{product.name}</Link></h3>
        <div className="pc__meta">
          <span className="price">{formatPrice(product.price)}</span>
          <Stars value={product.rating} size={11} />
        </div>
        <button type="button" className="btn btn--outline btn--small pc__add" onClick={() => addItem(product)} disabled={soldOut}>{soldOut ? 'Sold out' : 'Add to bag'}</button>
      </div>
    </article>
  )
}
