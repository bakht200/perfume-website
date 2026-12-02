import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import PageHero from '../components/ui/PageHero'
import StatusBadge from '../components/ui/StatusBadge'
import { CUSTOMER_STEPS, ORDER_FLOW, customerProgress } from '../lib/orderFlow'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { fmtDate } from '../lib/format'
import { trackOrder } from '../services/orderService'

// Guests (and customers) check an order with its number and the email used at checkout.
export default function TrackOrder() {
  useDocumentTitle('Track your order')
  const [params] = useSearchParams()
  const [form, setForm] = useState({ id: params.get('id') ?? '', email: '' })
  const [order, setOrder] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const onSubmit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const found = await trackOrder(form.id, form.email)
      if (!found) setError('We could not find an order with those details. Check the order number and email.')
      setOrder(found)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const progress = order ? customerProgress(order.status) : null

  return (
    <>
      <PageHero title="Track your order" subtitle="Use the order number from your confirmation and the email you checked out with." crumbs={[{ label: 'Track order' }]} />
      <div className="container section section--tight">
        <form className="form track__form" onSubmit={onSubmit}>
          <label className="field"><span>Order number</span><input required value={form.id} onChange={(e) => setForm({ ...form, id: e.target.value })} placeholder="SL-480101" /></label>
          <label className="field"><span>Email used at checkout</span><input type="email" required autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
          {error && <p className="form__error" role="alert">{error}</p>}
          <button className="btn" type="submit" disabled={busy}>{busy ? 'Checking…' : 'Track order'}</button>
        </form>

        {order && (
          <section className="track__result" aria-label={`Order ${order.id}`}>
            <p className="eyebrow">Order {order.id} · placed {fmtDate(order.createdAt)}</p>
            <h2>{ORDER_FLOW[order.status]?.customer ?? order.status}</h2>
            <StatusBadge status={order.status} />
            {progress?.exception && <p className="muted">{progress.exception}</p>}
            {progress && progress.step >= 0 && (
              <ol className="track__steps">
                {CUSTOMER_STEPS.map((label, i) => (
                  <li key={label} className={i <= progress.step ? 'is-done' : ''}>{label}</li>
                ))}
              </ol>
            )}
            {order.courier && (
              <p>
                Courier: <strong>{order.courier}</strong>
                {order.trackingNumber && <> · Tracking number <strong>{order.trackingNumber}</strong></>}
                {order.trackingUrl && <> · <a href={order.trackingUrl} target="_blank" rel="noreferrer">Track with the courier</a></>}
              </p>
            )}
            {order.timeline.length > 0 && (
              <ul className="track__history">
                {[...order.timeline].reverse().map((t, i) => (
                  <li key={`${t.at}-${i}`}><span className="muted small">{fmtDate(t.at)}</span> {ORDER_FLOW[t.status]?.customer ?? t.status}{t.note && <span className="muted small"> · {t.note}</span>}</li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>
    </>
  )
}
