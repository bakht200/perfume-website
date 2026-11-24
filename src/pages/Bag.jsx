import { Link } from 'react-router-dom'
import SmartImage from '../components/ui/SmartImage'
import PageHero from '../components/ui/PageHero'
import Qty from '../components/ui/Qty'
import Icon from '../components/ui/Icon'
import ShippingProgress from '../components/ui/ShippingProgress'
import { useCart } from '../context/CartContext'
import { formatPrice } from '../lib/useAsync'
import { shippingFor } from '../lib/shop'
import { useDocumentTitle } from '../lib/useDocumentTitle'

export default function Bag() {
  const { items, updateQty, removeItem, subtotal } = useCart()
  const shipping = shippingFor(subtotal)
  useDocumentTitle('Your bag')

  if (!items.length) {
    return (
      <>
        <PageHero title="Your bag" crumbs={[{ label: 'Bag' }]} />
        <div className="container section empty">
          <Icon name="bag" size={52} strokeWidth={1} />
          <p>Your bag is empty.</p>
          <Link to="/shop" className="btn">Continue shopping</Link>
        </div>
      </>
    )
  }

  return (
    <>
      <PageHero title="Your bag" subtitle={`${items.length} ${items.length === 1 ? 'item' : 'items'}`} crumbs={[{ label: 'Bag' }]} />
      <div className="container section section--tight">
        <div className="split split--top split--wide-left">
          <div>
            <ShippingProgress subtotal={subtotal} />
            {items.map((i) => (
              <div key={i.id} className="line">
                <Link to={i.href ?? `/product/${i.slug}`} className="line__img"><SmartImage src={i.image} alt={i.name} ratio="3 / 4" /></Link>
                <div className="line__info">
                  {i.tag && <span className="item-tag">{i.tag}</span>}
                  <Link to={i.href ?? `/product/${i.slug}`} className="line__name">{i.name}</Link>
                  <p className="small muted">{i.size} · {formatPrice(i.price)}</p>
                  {i.details && <p className="small muted item-details">{i.details}</p>}
                  <button type="button" className="link-btn small" onClick={() => removeItem(i.id)}>Remove</button>
                </div>
                <Qty value={i.qty} min={0} onChange={(q) => updateQty(i.id, q)} label={`${i.name} quantity`} />
                <div className="price line__total">{formatPrice(i.price * i.qty)}</div>
              </div>
            ))}
            <Link to="/shop" className="back-link"><Icon name="arrow-left" size={16} /> Continue shopping</Link>
          </div>
          <aside className="summary">
            <h3>Order summary</h3>
            <p className="summary__row"><span>Subtotal</span><span>{formatPrice(subtotal)}</span></p>
            <p className="summary__row"><span>Shipping</span><span>{shipping ? formatPrice(shipping) : 'Free'}</span></p>
            <p className="summary__row summary__total"><span>Total</span><span>{formatPrice(subtotal + shipping)}</span></p>
            <Link to="/checkout" className="btn btn--block">Checkout</Link>
            <p className="small muted center summary__note"><Icon name="shield" size={14} /> Secure checkout</p>
          </aside>
        </div>
      </div>
    </>
  )
}
