import { Link, useLocation } from 'react-router-dom'
import { formatPrice } from '../lib/useAsync'
import { useDocumentTitle } from '../lib/useDocumentTitle'

export default function OrderConfirmation() {
  const order = useLocation().state?.order
  useDocumentTitle('Order confirmed')

  return (
    <div className="container page confirm">
      <svg className="confirm__check" viewBox="0 0 52 52" aria-hidden="true">
        <rect x="2" y="2" width="48" height="48" rx="14" fill="none" />
        <path d="M14 27l8 8 16-17" fill="none" />
      </svg>
      <p className="eyebrow">Order confirmed</p>
      <h1>Thank you for your order</h1>
      {order ? (
        <>
          <p>Order <strong>{order.id}</strong> · Total {formatPrice(order.total)}</p>
          <p className="muted">A confirmation will be sent to {order.customer.email}.</p>
        </>
      ) : (
        <p className="muted">Your order has been placed.</p>
      )}
      <div className="confirm__actions">
        {order && <Link to={`/track-order?id=${encodeURIComponent(order.id)}`} className="btn btn--outline">Track this order</Link>}
        <Link to="/shop" className="btn">Continue shopping</Link>
      </div>
    </div>
  )
}
