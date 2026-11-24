import { useState } from 'react'
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom'
import SmartImage from '../../components/ui/SmartImage'
import StatusBadge from '../../components/ui/StatusBadge'
import { formatPrice, useAsync } from '../../lib/useAsync'
import { useDocumentTitle } from '../../lib/useDocumentTitle'
import { ORDER_STATUSES } from '../../lib/statuses'
import { deleteOrder, getOrder, updateOrderStatus } from '../../services/orderService'
import { PageHead, Skeleton, fmtDateTime } from '../ui'

export default function OrderDetail() {
  const { id } = useParams()
  useDocumentTitle(`Order ${id} · Admin`)
  const { showToast } = useOutletContext()
  const navigate = useNavigate()
  const [v, setV] = useState(0)
  const [status, setStatus] = useState('')
  const [note, setNote] = useState('')
  const { data: o, loading } = useAsync(() => getOrder(id), [id, v])

  if (loading && !o) return <><PageHead title={`Order ${id}`} /><Skeleton rows={8} /></>
  if (!o) return <><PageHead title="Order not found" back={{ to: '/admin/orders', label: 'Orders' }} /></>

  const next = status || o.status
  const update = async (e) => {
    e.preventDefault()
    await updateOrderStatus(o.id, next, note.trim())
    showToast(`Order marked as ${ORDER_STATUSES.find((s) => s.id === next).label.toLowerCase()}`)
    setNote('')
    setStatus('')
    setV((n) => n + 1)
  }
  const remove = async () => {
    if (!window.confirm(`Delete order ${o.id}?`)) return
    await deleteOrder(o.id)
    showToast('Order deleted')
    navigate('/admin/orders')
  }

  return (
    <>
      <PageHead title={`Order ${o.id}`} sub={`Placed ${fmtDateTime(o.createdAt)}`} back={{ to: '/admin/orders', label: 'Orders' }}>
        <StatusBadge status={o.status} />
      </PageHead>

      <div className="a-formgrid">
        <div className="a-stack">
          <section className="a-card">
            <h2>Items</h2>
            <ul className="a-items">
              {o.items.map((i, idx) => (
                <li key={`${i.id}-${idx}`}>
                  <span className="a-prod__img"><SmartImage src={i.image} alt="" ratio="1 / 1" /></span>
                  <span className="a-items__info">
                    <strong>{i.name}{i.tag && <span className="a-tag">{i.tag}</span>}</strong>
                    <small>{i.size}</small>
                    {i.details && <small>{i.details}</small>}
                  </span>
                  <span className="a-items__qty">× {i.qty}</span>
                  <b>{formatPrice(i.price * i.qty)}</b>
                </li>
              ))}
            </ul>
            <dl className="a-sums">
              <div><dt>Subtotal</dt><dd>{formatPrice(o.subtotal)}</dd></div>
              <div><dt>Shipping</dt><dd>{o.shipping ? formatPrice(o.shipping) : 'Free'}</dd></div>
              <div className="a-sums__total"><dt>Total</dt><dd>{formatPrice(o.total)}</dd></div>
            </dl>
          </section>

          <section className="a-card">
            <h2>Timeline</h2>
            <ol className="a-timeline">
              {[...o.timeline].reverse().map((t, i) => (
                <li key={i} className={i === 0 ? 'is-current' : ''}>
                  <StatusBadge status={t.status} />
                  <span>{fmtDateTime(t.at)}</span>
                  {t.note && <p>{t.note}</p>}
                </li>
              ))}
            </ol>
          </section>
        </div>

        <div className="a-stack">
          <form className="a-card form" onSubmit={update}>
            <h2>Update status</h2>
            <label className="field"><span>Status</span>
              <select value={next} onChange={(e) => setStatus(e.target.value)}>{ORDER_STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select>
            </label>
            <label className="field"><span>Note (optional)</span><textarea rows="3" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Tracking number, delay reason…" /></label>
            <button className="btn" type="submit" disabled={next === o.status && !note.trim()}>Save update</button>
          </form>

          <section className="a-card">
            <h2>Customer</h2>
            <dl className="a-dl">
              <div><dt>Name</dt><dd>{o.customer.name}</dd></div>
              <div><dt>Email</dt><dd><a href={`mailto:${o.customer.email}`}>{o.customer.email}</a></dd></div>
              <div><dt>Phone</dt><dd><a href={`tel:${o.customer.phone}`}>{o.customer.phone}</a></dd></div>
              <div><dt>Ship to</dt><dd>{o.customer.address}, {o.customer.city}</dd></div>
              <div><dt>Payment</dt><dd>{o.payment === 'card' ? 'Card' : 'Cash on delivery'}</dd></div>
            </dl>
          </section>
          <button type="button" className="btn btn--outline btn--danger" onClick={remove}>Delete order</button>
          <Link to="/admin/orders" className="link-btn small center">Back to all orders</Link>
        </div>
      </div>
    </>
  )
}
