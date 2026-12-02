import { formatPrice } from '../../lib/useAsync'
import { statusLabel } from '../../lib/statuses'
import { amountDue, paymentLabel } from '../../lib/receipt'
import { STORE } from '../../lib/store'
import './receipt.css'

const fmtDate = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

// variant "receipt": customer copy with prices, goes inside the parcel.
// variant "slip":    packing slip without prices, for the person packing the order.
export default function Receipt({ order, variant = 'receipt', store = STORE }) {
  const slip = variant === 'slip'
  const due = amountDue(order)
  const units = order.items.reduce((n, i) => n + i.qty, 0)

  return (
    <article className="rc" aria-label={`${slip ? 'Packing slip' : 'Receipt'} ${order.id}`}>
      <header className="rc__head">
        <div className="rc__brand">
          <span className="rc__name">{store.name}</span>
          <span className="rc__tag">{store.tagline}</span>
        </div>
        <div className="rc__title">
          <h2>{slip ? 'Packing slip' : 'Receipt'}</h2>
          <p className="rc__no">{order.id}</p>
        </div>
      </header>

      <div className="rc__meta">
        <section>
          <h3>Deliver to</h3>
          <p><strong>{order.customer.name}</strong></p>
          <p>{order.customer.address}</p>
          <p>{order.customer.city}</p>
          <p>{order.customer.phone}</p>
        </section>
        <section>
          <h3>Order details</h3>
          <dl>
            <div><dt>Order no.</dt><dd>{order.id}</dd></div>
            <div><dt>Date</dt><dd>{fmtDate(order.createdAt)}</dd></div>
            <div><dt>Payment</dt><dd>{paymentLabel(order)}</dd></div>
            <div><dt>Status</dt><dd>{statusLabel(order.status)}</dd></div>
            {order.courier && <div><dt>Courier</dt><dd>{order.courier}</dd></div>}
            {(order.trackingNumber || order.tracking_number) && <div><dt>Tracking</dt><dd>{order.trackingNumber ?? order.tracking_number}</dd></div>}
          </dl>
        </section>
      </div>

      <table className="rc__items">
        <thead>
          <tr>
            <th>Item</th><th>Size</th><th className="rc__num">Qty</th>
            {slip ? <th className="rc__tick">Packed</th> : <><th className="rc__num">Price</th><th className="rc__num">Total</th></>}
          </tr>
        </thead>
        <tbody>
          {order.items.map((i, idx) => (
            <tr key={`${i.id ?? i.slug ?? i.name}-${idx}`}>
              <td>
                <strong>{i.name}</strong>
                {i.details && <small>{i.details}</small>}
              </td>
              <td>{i.size ?? '—'}</td>
              <td className="rc__num">{i.qty}</td>
              {slip ? <td className="rc__tick"><span className="rc__box" /></td> : <><td className="rc__num">{formatPrice(i.price)}</td><td className="rc__num">{formatPrice(i.price * i.qty)}</td></>}
            </tr>
          ))}
        </tbody>
      </table>

      {slip ? (
        <div className="rc__sign">
          <p>{units} item{units === 1 ? '' : 's'} to pack</p>
          <span>Packed by ______________</span>
          <span>Checked by ______________</span>
        </div>
      ) : (
        <div className="rc__totals">
          <dl>
            <div><dt>Subtotal</dt><dd>{formatPrice(order.subtotal)}</dd></div>
            <div><dt>Shipping</dt><dd>{order.shipping ? formatPrice(order.shipping) : 'Free'}</dd></div>
            <div className="rc__grand"><dt>Total</dt><dd>{formatPrice(order.total)}</dd></div>
          </dl>
          <div className={`rc__pay ${due ? 'is-due' : 'is-paid'}`}>
            {due ? (
              <>
                <span>Cash on delivery</span>
                <strong>Please pay {formatPrice(due)}</strong>
              </>
            ) : (
              <>
                <span>Payment</span>
                <strong>Paid</strong>
              </>
            )}
          </div>
        </div>
      )}

      {order.customer.notes && <p className="rc__note"><strong>Delivery note:</strong> {order.customer.notes}</p>}

      <footer className="rc__foot">
        {!slip && <p>{store.receiptFooter}</p>}
        {!slip && <p>Not happy with your order? Contact us within {store.returnWindowDays} days of delivery and we will make it right. Please keep this receipt.</p>}
        <p className="rc__contact">{store.email} · {store.phone} · {store.address}</p>
      </footer>
    </article>
  )
}
