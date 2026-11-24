import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useCart } from '../context/CartContext'
import { formatPrice } from '../lib/useAsync'

// Phase 2: front-end only. Phase 5 will create an `orders` row in Supabase here.
export default function Checkout() {
  const { items, subtotal, clear } = useCart()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', email: '', phone: '', address: '', city: '', payment: 'cod' })
  const shipping = subtotal >= 100 ? 0 : 8

  if (!items.length) return <div className="container page center"><h1>Nothing to checkout</h1><Link to="/shop" className="btn">Shop</Link></div>

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value })
  const onSubmit = (e) => {
    e.preventDefault()
    const order = { id: `SL-${Date.now().toString().slice(-6)}`, items, total: subtotal + shipping, customer: form }
    clear()
    navigate('/order-confirmation', { state: { order } })
  }

  return (
    <div className="container page">
      <h1>Checkout</h1>
      <form className="split split--top split--wide-left" onSubmit={onSubmit}>
        <div className="form">
          <h3>Shipping details</h3>
          <input name="name" placeholder="Full name" required value={form.name} onChange={onChange} />
          <input name="email" type="email" placeholder="Email" required value={form.email} onChange={onChange} />
          <input name="phone" placeholder="Phone" required value={form.phone} onChange={onChange} />
          <input name="address" placeholder="Address" required value={form.address} onChange={onChange} />
          <input name="city" placeholder="City" required value={form.city} onChange={onChange} />
          <h3>Payment</h3>
          <label><input type="radio" name="payment" value="cod" checked={form.payment === 'cod'} onChange={onChange} /> Cash on delivery</label>
          <label><input type="radio" name="payment" value="card" checked={form.payment === 'card'} onChange={onChange} /> Card (coming soon)</label>
        </div>
        <aside className="summary">
          <h3>Your order</h3>
          {items.map((i) => <p key={i.id} className="summary__row"><span>{i.name} × {i.qty}</span><span>{formatPrice(i.price * i.qty)}</span></p>)}
          <p className="summary__row"><span>Shipping</span><span>{shipping ? formatPrice(shipping) : 'Free'}</span></p>
          <p className="summary__row summary__total"><span>Total</span><span>{formatPrice(subtotal + shipping)}</span></p>
          <button className="btn btn--block" type="submit">Place order</button>
        </aside>
      </form>
    </div>
  )
}
