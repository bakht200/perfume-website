import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import SmartImage from '../components/ui/SmartImage'
import ProductGrid from '../components/ui/ProductGrid'
import { useAsync, formatPrice } from '../lib/useAsync'
import { getProductBySlug, getProducts } from '../services/productService'
import { useCart } from '../context/CartContext'
import { useWishlist } from '../context/WishlistContext'

export default function ProductDetail() {
  const { slug } = useParams()
  const { addItem } = useCart()
  const wishlist = useWishlist()
  const [qty, setQty] = useState(1)
  const { data: product, loading } = useAsync(() => getProductBySlug(slug), [slug])
  const related = useAsync(() => getProducts({ scent: product?.scent }), [product?.scent])

  if (loading) return <div className="container page"><p className="muted">Loading…</p></div>
  if (!product) return <div className="container page"><h1>Product not found</h1><Link to="/shop" className="btn">Back to shop</Link></div>

  return (
    <div className="container page">
      <p className="small muted"><Link to="/shop">Shop</Link> / {product.name}</p>
      <div className="split split--top">
        <SmartImage src={product.image} alt={product.name} ratio="4 / 5" />
        <div className="detail">
          {product.badge && <span className="badge badge--static">{product.badge}</span>}
          <h1>{product.name}</h1>
          <p className="price price--lg">{formatPrice(product.price)} <span className="muted small">· {product.size}</span></p>
          <p>★ {product.rating} rating</p>
          <p>{product.description}</p>
          <p><strong>Notes:</strong> {product.notes.join(', ')}</p>
          <div className="detail__actions">
            <div className="qty">
              <button onClick={() => setQty(Math.max(1, qty - 1))}>−</button>
              <span>{qty}</span>
              <button onClick={() => setQty(qty + 1)}>+</button>
            </div>
            <button className="btn" onClick={() => addItem(product, qty)}>Add to bag</button>
            <button className="btn btn--outline" onClick={() => wishlist.toggle(product.id)}>
              {wishlist.has(product.id) ? '♥ Saved' : '♡ Wishlist'}
            </button>
          </div>
        </div>
      </div>
      <h2 className="section__title">You may also like</h2>
      <ProductGrid products={related.data?.filter((p) => p.id !== product.id).slice(0, 4)} loading={related.loading} />
    </div>
  )
}
