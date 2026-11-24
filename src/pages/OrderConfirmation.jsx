import { Link, useLocation } from 'react-router-dom'
import { formatPrice } from '../lib/useAsync'

export default function OrderConfirmation() {
  const order = useLocation().state?.order

  return (
    <div className="container page center">
      <h1>Thank you for your order</h1>
      {order ? (
        <>
          <p>Order <strong>{order.id}</strong> · Total {formatPrice(order.total)}</p>
          <p className="muted">A confirmation will be sent to {order.customer.email}.</p>
        </>
      ) : (
        <p className="muted">Your order has been placed.</p>
      )}
      <Link to="/shop" className="btn">Continue shopping</Link>
    </div>
  )
}
