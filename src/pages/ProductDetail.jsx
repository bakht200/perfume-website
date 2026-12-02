import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import SmartImage from '../components/ui/SmartImage'
import ProductGrid from '../components/ui/ProductGrid'
import Accordion from '../components/ui/Accordion'
import Qty from '../components/ui/Qty'
import Stars from '../components/ui/Stars'
import Icon from '../components/ui/Icon'
import Reveal from '../components/ui/Reveal'
import { useAsync, formatPrice } from '../lib/useAsync'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { cap } from '../lib/shop'
import { getProductBySlug, getProducts } from '../services/productService'
import { useCart } from '../context/CartContext'
import { useWishlist } from '../context/WishlistContext'
import { FREE_SHIPPING_AT } from '../lib/shop'
import { STORE } from '../lib/store'

export default function ProductDetail() {
  const { slug } = useParams()
  const { addItem } = useCart()
  const wishlist = useWishlist()
  const [qty, setQty] = useState(1)
  const [added, setAdded] = useState(false)
  const [view, setView] = useState(0)
  const [zoom, setZoom] = useState(null)
  const timer = useRef(null)
  const { data: product, loading } = useAsync(() => getProductBySlug(slug), [slug])
  const related = useAsync(() => getProducts({ scent: product?.scent }), [product?.scent])
  useDocumentTitle(product?.name)
  const soldOut = product?.stock === 0
  useEffect(() => () => clearTimeout(timer.current), [])

  if (loading) {
    return (
      <div className="container page">
        <div className="split split--top">
          <div className="skeleton" style={{ aspectRatio: '4 / 5' }} />
          <div><div className="skeleton skeleton--line" style={{ width: '70%', height: 40 }} /><div className="skeleton skeleton--line" style={{ width: '40%' }} /><div className="skeleton skeleton--line" /><div className="skeleton skeleton--line" /></div>
        </div>
      </div>
    )
  }
  if (!product) {
    return (
      <div className="container page center empty">
        <h1>Product not found</h1>
        <p className="muted">We couldn&apos;t find that fragrance.</p>
        <Link to="/shop" className="btn">Back to shop</Link>
      </div>
    )
  }

  const mood = product.category === 'women' ? '/images/lifestyle/poster-1.jpg' : '/images/lifestyle/poster-2.jpg'
  const gallery = [
    { src: product.image, alt: product.name },
    { src: mood, alt: `${product.name} campaign` },
    { src: `/images/scents/${product.scent}.jpg`, alt: `${cap(product.scent)} ingredients` },
  ]
  const [top, heart, base] = product.notes

  const onAdd = () => {
    addItem(product, qty)
    setAdded(true)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setAdded(false), 1800)
  }
  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 })
  }

  return (
    <div className="container page">
      <nav className="crumbs crumbs--left" aria-label="Breadcrumb">
        <Link to="/">Home</Link><Link to="/shop">Shop</Link><span>{product.name}</span>
      </nav>

      <div className="split split--top split--product">
        <div className="gallery">
          <div className="gallery__main" onMouseMove={onMove} onMouseLeave={() => setZoom(null)}>
            <SmartImage key={view} src={gallery[view].src} alt={gallery[view].alt} ratio="4 / 5" priority className="gallery__img" style={zoom ? { transform: 'scale(1.7)', transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined} />
            {product.badge && <span className="badge">{product.badge}</span>}
          </div>
          <div className="gallery__thumbs">
            {gallery.map((g, i) => (
              <button key={g.src} type="button" className={i === view ? 'is-active' : ''} onClick={() => setView(i)} aria-label={`View image ${i + 1}`}>
                <SmartImage src={g.src} alt="" ratio="1 / 1" />
              </button>
            ))}
          </div>
        </div>

        <div className="detail">
          <p className="eyebrow">{cap(product.scent)} · {cap(product.category)}</p>
          <h1>{product.name}</h1>
          <div className="detail__rating"><Stars value={product.rating} size={15} /> <span>{product.rating} · 120+ reviews</span></div>
          <p className="price price--lg">{formatPrice(product.price)} <span className="muted small">· {product.size} Eau de Parfum</span></p>
          <p className="detail__desc">{product.description}</p>

          <div className="pyramid">
            <div><span>Top</span><strong>{top}</strong></div>
            <div><span>Heart</span><strong>{heart}</strong></div>
            <div><span>Base</span><strong>{base}</strong></div>
          </div>

          <div className="detail__actions">
            <Qty value={qty} onChange={(n) => setQty(Math.max(1, n))} />
            <button type="button" className={`btn detail__add ${added ? 'is-added' : ''}`} onClick={onAdd} disabled={soldOut}>
              {soldOut ? 'Sold out' : added ? <><Icon name="check" size={16} /> Added to bag</> : 'Add to bag'}
            </button>
            <button type="button" className={`btn btn--outline btn--icon ${wishlist.has(product.id) ? 'is-active' : ''}`} onClick={() => wishlist.toggle(product.id)} aria-label={wishlist.has(product.id) ? 'Remove from wishlist' : 'Add to wishlist'} aria-pressed={wishlist.has(product.id)}>
              <Icon name="heart" size={18} filled={wishlist.has(product.id)} />
            </button>
          </div>

          <ul className="detail__perks">
            <li><Icon name="truck" size={18} /> Free shipping over {formatPrice(FREE_SHIPPING_AT)}</li>
            <li><Icon name="gift" size={18} /> Complimentary gift wrap</li>
            <li><Icon name="shield" size={18} /> 100% authentic</li>
          </ul>

          <Accordion
            items={[
              { title: 'Fragrance notes', content: <p>Opens with <strong>{top}</strong>, flows into a heart of <strong>{heart}</strong> and settles on a base of <strong>{base}</strong>.</p> },
              { title: 'Details', content: <ul className="plain"><li>Size: {product.size}</li><li>Concentration: Eau de Parfum</li><li>Family: {cap(product.scent)}</li><li>Longevity: 8–10 hours</li></ul> },
              { title: 'Shipping & returns', content: <p>Free standard shipping on orders over {formatPrice(FREE_SHIPPING_AT)}. Unopened products can be returned within {STORE.returnWindowDays} days of delivery for a full refund.</p> },
            ]}
          />
        </div>
      </div>

      <Reveal className="section__head section__head--spaced">
        <p className="eyebrow">Complete the collection</p>
        <h2>You may also like</h2>
      </Reveal>
      <ProductGrid products={related.data?.filter((p) => p.id !== product.id).slice(0, 4)} loading={related.loading} empty="More fragrances coming soon." />

      <div className="sticky-buy">
        <div><strong>{product.name}</strong><span>{formatPrice(product.price * qty)}</span></div>
        <button type="button" className="btn" onClick={onAdd} disabled={soldOut}>{soldOut ? 'Sold out' : added ? 'Added ✓' : 'Add to bag'}</button>
      </div>
    </div>
  )
}
