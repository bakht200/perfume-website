import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import PageHero from '../components/ui/PageHero'
import SmartImage from '../components/ui/SmartImage'
import { useCart } from '../context/CartContext'
import { formatPrice } from '../lib/useAsync'
import { shippingFor } from '../lib/shop'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { createOrder } from '../services/orderService'

// Orders go through orderService: the place_order database function in backend mode, the browser in demo mode.
export default function Checkout() {
  const { items, subtotal, clear } = useCart()
  const navigate = useNavigate()
  const [placing, setPlacing] = useState(false)
  const [error, setError] = useState('')
  const [form, setForm] = useState({ name: '', email: '', phone: '', address: '', city: '', payment: 'cod' })
  // One key per checkout: a double tap or a retry after a dropped connection cannot create two orders.
  const [idempotencyKey] = useState(() => crypto.randomUUID())
  const shipping = shippingFor(subtotal)
  useDocumentTitle('Checkout')

  if (!items.length) {
    return (
      <>
        <PageHero title="Checkout" crumbs={[{ label: 'Checkout' }]} />
        <div className="container section empty"><p>Nothing to checkout yet.</p><Link to="/shop" className="btn">Shop perfumes</Link></div>
      </>
    )
  }

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value })
  const onSubmit = async (e) => {
    e.preventDefault()
    setPlacing(true)
    setError('')
    try {
      const order = await createOrder({ items, customer: form, payment: form.payment, subtotal, shipping, total: subtotal + shipping, idempotencyKey })
      clear()
      navigate('/order-confirmation', { state: { order } })
    } catch (err) {
      setError(err.message)
      setPlacing(false)
    }
  }

  return (
    <>
      <PageHero title="Checkout" crumbs={[{ label: 'Bag', to: '/bag' }, { label: 'Checkout' }]} />
      <div className="container section section--tight">
        <form className="split split--top split--wide-left" onSubmit={onSubmit}>
          <div className="form">
            <h3>Shipping details</h3>
            <div className="form__row">
              <label className="field"><span>Full name</span><input name="name" autoComplete="name" required value={form.name} onChange={onChange} /></label>
              <label className="field"><span>Phone</span><input name="phone" type="tel" autoComplete="tel" required value={form.phone} onChange={onChange} /></label>
            </div>
            <label className="field"><span>Email</span><input name="email" type="email" autoComplete="email" required value={form.email} onChange={onChange} /></label>
            <label className="field"><span>Address</span><input name="address" autoComplete="street-address" required value={form.address} onChange={onChange} /></label>
            <label className="field"><span>City</span><input name="city" autoComplete="address-level2" required value={form.city} onChange={onChange} /></label>
            <h3>Payment</h3>
            <label className={`radio ${form.payment === 'cod' ? 'is-active' : ''}`}><input type="radio" name="payment" value="cod" checked={form.payment === 'cod'} onChange={onChange} /> Cash on delivery</label>
            <label className={`radio ${form.payment === 'card' ? 'is-active' : ''}`}><input type="radio" name="payment" value="card" checked={form.payment === 'card'} onChange={onChange} /> Card <span className="muted small">(coming soon)</span></label>
          </div>
          <aside className="summary">
            <h3>Your order</h3>
            {items.map((i) => (
              <div key={i.id} className="summary__item">
                <div className="summary__thumb"><SmartImage src={i.image} alt="" ratio="1 / 1" /><span>{i.qty}</span></div>
                <span className="summary__name">{i.name}<small>{i.size}</small>{i.details && <small>{i.details}</small>}</span>
                <span>{formatPrice(i.price * i.qty)}</span>
              </div>
            ))}
            <p className="summary__row"><span>Subtotal</span><span>{formatPrice(subtotal)}</span></p>
            <p className="summary__row"><span>Shipping</span><span>{shipping ? formatPrice(shipping) : 'Free'}</span></p>
            <p className="summary__row summary__total"><span>Total</span><span>{formatPrice(subtotal + shipping)}</span></p>
            {error && <p className="form__error" role="alert">{error}</p>}
            <button className="btn btn--block" type="submit" disabled={placing}>{placing ? 'Placing order…' : 'Place order'}</button>
          </aside>
        </form>
      </div>
    </>
  )
}
