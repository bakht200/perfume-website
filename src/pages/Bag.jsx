import { Link } from 'react-router-dom'
import SmartImage from '../components/ui/SmartImage'
import { useCart } from '../context/CartContext'
import { formatPrice } from '../lib/useAsync'

export default function Bag() {
  const { items, updateQty, removeItem, subtotal } = useCart()

  if (!items.length) {
    return (
      <div className="container page center">
        <h1>Your bag is empty</h1>
        <Link to="/shop" className="btn">Continue shopping</Link>
      </div>
    )
  }

  return (
    <div className="container page">
      <h1>Your bag</h1>
      <div className="split split--top split--wide-left">
        <div>
          {items.map((i) => (
            <div key={i.id} className="line">
              <SmartImage src={i.image} alt={i.name} ratio="1 / 1" className="line__img" />
              <div className="line__info">
                <Link to={`/product/${i.slug}`}><strong>{i.name}</strong></Link>
                <p className="small muted">{i.size}</p>
                <button className="link-btn" onClick={() => removeItem(i.id)}>Remove</button>
              </div>
              <div className="qty">
                <button onClick={() => updateQty(i.id, i.qty - 1)}>−</button>
                <span>{i.qty}</span>
                <button onClick={() => updateQty(i.id, i.qty + 1)}>+</button>
              </div>
              <div className="price">{formatPrice(i.price * i.qty)}</div>
            </div>
          ))}
        </div>
        <aside className="summary">
          <h3>Order summary</h3>
          <p className="summary__row"><span>Subtotal</span><span>{formatPrice(subtotal)}</span></p>
          <p className="summary__row"><span>Shipping</span><span>{subtotal >= 100 ? 'Free' : formatPrice(8)}</span></p>
          <p className="summary__row summary__total"><span>Total</span><span>{formatPrice(subtotal + (subtotal >= 100 ? 0 : 8))}</span></p>
          <Link to="/checkout" className="btn btn--block">Checkout</Link>
        </aside>
      </div>
    </div>
  )
}
