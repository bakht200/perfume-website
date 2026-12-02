import { useState } from 'react'
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom'
import Icon from '../../components/ui/Icon'
import SmartImage from '../../components/ui/SmartImage'
import StatusBadge from '../../components/ui/StatusBadge'
import { formatPrice, useAsync } from '../../lib/useAsync'
import { useDocumentTitle } from '../../lib/useDocumentTitle'
import { ORDER_FLOW, PAYMENT_STATUSES, adminActions } from '../../lib/orderFlow'
import { COURIERS } from '../../lib/store'
import { useBackend } from '../../lib/backend'
import { addOrderNote, deleteOrder, getOrder, transitionOrder } from '../../services/orderService'
import { PageHead, Skeleton, fmtDateTime } from '../ui'

// Turns the dialog's answers into the `meta` object transition_order() expects.
function buildMeta(action, form) {
  const meta = {}
  if (action.fields.includes('courier')) {
    meta.courier = form.courier
    meta.tracking_number = form.tracking_number.trim()
    if (form.tracking_url?.trim()) meta.tracking_url = form.tracking_url.trim()
  }
  if (action.fields.includes('restock')) meta.restock = form.restock === 'yes'
  if (action.fields.includes('amount')) {
    meta.amount = Number(form.amount)
    meta.method = form.method.trim()
    meta.reference = form.reference.trim()
  }
  return meta
}

const isFilled = (action, form, key) => (key === 'restock' ? form.restock === 'yes' || form.restock === 'no' : String(form[key] ?? '').trim() !== '')

export default function OrderDetail() {
  const { id } = useParams()
  useDocumentTitle(`Order ${id} · Admin`)
  const { showToast } = useOutletContext()
  const navigate = useNavigate()
  const [v, setV] = useState(0)
  const [action, setAction] = useState(null)
  const [form, setForm] = useState({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const { data: o, loading } = useAsync(() => getOrder(id), [id, v])

  if (loading && !o) return <><PageHead title={`Order ${id}`} /><Skeleton rows={8} /></>
  if (!o) return <><PageHead title="Order not found" back={{ to: '/admin/orders', label: 'Orders' }} /></>

  const actions = adminActions(o)
  const set = (k, val) => setForm((f) => ({ ...f, [k]: val }))
  const choose = (a) => {
    setAction(a)
    setForm({ amount: String(o.total), restock: '' })
    setError('')
  }

  const runAction = async (e) => {
    e.preventDefault()
    const missing = action.required.find((k) => !isFilled(action, form, k))
    if (missing) {
      setError('Please fill in the highlighted fields.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await transitionOrder(o.id, action.to, { note: form.note?.trim() ?? '', meta: buildMeta(action, form), expectedFrom: o.status })
      showToast(`${o.id}: ${ORDER_FLOW[action.to].label.toLowerCase()}`)
      setAction(null)
      setForm({})
      setV((n) => n + 1)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const saveNote = async (e) => {
    e.preventDefault()
    if (!note.trim()) return
    setBusy(true)
    try {
      await addOrderNote(o.id, note.trim(), false)
      setNote('')
      setV((n) => n + 1)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!window.confirm(`Delete order ${o.id}?`)) return
    try {
      await deleteOrder(o.id)
      showToast('Order deleted')
      navigate('/admin/orders')
    } catch (err) {
      showToast(err.message, 'error')
    }
  }

  const field = (key) => action?.fields.includes(key)
  const req = (key) => (action?.required.includes(key) ? ' *' : '')

  return (
    <>
      <PageHead
        title={`Order ${o.id}`}
        sub={`Placed ${fmtDateTime(o.createdAt)}${o.receiptPrintedAt ? ` · Receipt printed ${fmtDateTime(o.receiptPrintedAt)}` : ''}`}
        back={{ to: '/admin/orders', label: 'Orders' }}
      >
        <StatusBadge status={o.status} />
        <Link to={`/admin/receipts?ids=${encodeURIComponent(o.id)}`} className="btn btn--small"><Icon name="printer" size={14} /> Print receipt</Link>
        <Link to={`/admin/receipts?ids=${encodeURIComponent(o.id)}&type=slip`} className="btn btn--outline btn--small">Packing slip</Link>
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
            <p className="muted small">Payment: {o.payment === 'card' ? 'Card' : 'Cash on delivery'} · {PAYMENT_STATUSES[o.paymentStatus] ?? o.paymentStatus}</p>
          </section>

          <section className="a-card">
            <h2>Timeline</h2>
            <ol className="a-timeline">
              {[...o.timeline].reverse().map((t, i) => (
                <li key={`${t.at}-${i}`} className={i === 0 ? 'is-current' : ''}>
                  <StatusBadge status={t.status} />
                  <span>{fmtDateTime(t.at)}</span>
                  {t.note && <p>{t.note}</p>}
                </li>
              ))}
            </ol>
            {o.notes?.length > 0 && (
              <>
                <h3>Notes</h3>
                <ul className="a-notes-list">
                  {[...o.notes].reverse().map((n, i) => (
                    <li key={`${n.at}-${i}`}><span className="muted small">{fmtDateTime(n.at)}</span><p>{n.note}</p></li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </div>

        <div className="a-stack">
          <section className="a-card form">
            <h2>Next step</h2>
            {actions.length === 0 ? (
              <p className="muted">Nothing more to do on this order.</p>
            ) : (
              <div className="a-nextsteps">
                {actions.map((a) => (
                  <button
                    key={a.to}
                    type="button"
                    className={`btn btn--small ${a.tone === 'danger' ? 'btn--outline btn--danger' : 'btn--outline'}`}
                    aria-pressed={action?.to === a.to}
                    onClick={() => choose(a)}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            )}

            {action && (
              <form className="a-stack" onSubmit={runAction} noValidate>
                <p><strong>{action.label}</strong> <span className="muted small">→ {ORDER_FLOW[action.to].label}</span></p>
                {field('courier') && (
                  <label className="field"><span>Courier{req('courier')}</span>
                    <select value={form.courier ?? ''} onChange={(e) => set('courier', e.target.value)}>
                      <option value="">Choose…</option>
                      {COURIERS.map((c) => <option key={c}>{c}</option>)}
                    </select>
                  </label>
                )}
                {field('tracking_number') && <label className="field"><span>Tracking number{req('tracking_number')}</span><input value={form.tracking_number ?? ''} onChange={(e) => set('tracking_number', e.target.value)} /></label>}
                {field('tracking_url') && <label className="field"><span>Tracking link (optional)</span><input type="url" value={form.tracking_url ?? ''} onChange={(e) => set('tracking_url', e.target.value)} placeholder="https://" /></label>}
                {field('restock') && (
                  <fieldset className="a-notes">
                    <legend>Put the items back into stock?{req('restock')}</legend>
                    <label className="radio"><input type="radio" name="restock" value="yes" checked={form.restock === 'yes'} onChange={() => set('restock', 'yes')} /> Yes, restock</label>
                    <label className="radio"><input type="radio" name="restock" value="no" checked={form.restock === 'no'} onChange={() => set('restock', 'no')} /> No, write off</label>
                  </fieldset>
                )}
                {field('amount') && <label className="field"><span>Refund amount (PKR){req('amount')}</span><input type="number" min="1" max={o.total} step="1" value={form.amount ?? ''} onChange={(e) => set('amount', e.target.value)} /></label>}
                {field('method') && <label className="field"><span>Refund method{req('method')}</span><input value={form.method ?? ''} onChange={(e) => set('method', e.target.value)} placeholder="e.g. JazzCash, Easypaisa, bank transfer" /></label>}
                {field('reference') && <label className="field"><span>Reference{req('reference')}</span><input value={form.reference ?? ''} onChange={(e) => set('reference', e.target.value)} placeholder="Transaction ID" /></label>}
                {field('note') && (
                  <label className="field"><span>{action.required.includes('note') ? 'Reason *' : 'Note (optional)'}</span>
                    <textarea rows="3" value={form.note ?? ''} onChange={(e) => set('note', e.target.value)} />
                  </label>
                )}
                {error && <p className="form__error" role="alert">{error}</p>}
                <div className="a-drop__btns">
                  <button className={`btn ${action.tone === 'danger' ? 'btn--danger' : ''}`} type="submit" disabled={busy}>{busy ? 'Saving…' : 'Confirm'}</button>
                  <button type="button" className="link-btn small" onClick={() => setAction(null)}>Cancel</button>
                </div>
              </form>
            )}
          </section>

          <form className="a-card form" onSubmit={saveNote}>
            <h2>Internal note</h2>
            <label className="field"><span>Only the team sees this</span><textarea rows="2" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Customer asked for delivery after 6 pm" /></label>
            <button className="btn btn--outline btn--small" type="submit" disabled={busy || !note.trim()}>Add note</button>
          </form>

          <section className="a-card">
            <h2>Customer</h2>
            <dl className="a-dl">
              <div><dt>Name</dt><dd>{o.customer.name}</dd></div>
              <div><dt>Email</dt><dd><a href={`mailto:${o.customer.email}`}>{o.customer.email}</a></dd></div>
              <div><dt>Phone</dt><dd><a href={`tel:${o.customer.phone}`}>{o.customer.phone}</a></dd></div>
              <div><dt>Ship to</dt><dd>{o.customer.address}, {o.customer.city}</dd></div>
              {o.courier && <div><dt>Courier</dt><dd>{o.courier}{o.trackingNumber && ` · ${o.trackingNumber}`}</dd></div>}
              {o.deliveryAttempts > 0 && <div><dt>Delivery attempts</dt><dd>{o.deliveryAttempts} of 3</dd></div>}
            </dl>
          </section>
          {!useBackend && <button type="button" className="btn btn--outline btn--danger" onClick={remove}>Delete order (demo)</button>}
          <Link to="/admin/orders" className="link-btn small center">Back to all orders</Link>
        </div>
      </div>
    </>
  )
}
