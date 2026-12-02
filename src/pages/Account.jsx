import { useState } from 'react'
import { Link } from 'react-router-dom'
import PageHero from '../components/ui/PageHero'
import Reveal from '../components/ui/Reveal'
import Icon from '../components/ui/Icon'
import StatusBadge from '../components/ui/StatusBadge'
import { formatPrice, useAsync } from '../lib/useAsync'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { features } from '../lib/features'
import { acceptPerfumeQuote, cancelPerfumeRequest, getPerfumeRequests } from '../services/customService'
import { cancelMyOrder, getMyOrders, requestReturn } from '../services/orderService'
import { useAuth } from '../context/AuthContext'
import { useBackend } from '../lib/backend'
import { fmtDate } from '../lib/format'
import { STORE } from '../lib/store'
import { canBuyerCancel, canBuyerReturn } from '../lib/orderFlow'

// Customer dashboard. Backend mode shows the signed-in customer's orders from the database.
// Demo mode shows the orders placed in this browser.
const cards = [
  { icon: 'user', title: 'Profile', text: 'Your sign-in details and contact information.' },
  { icon: 'heart', title: 'Wishlist', text: 'Your saved fragrances.', to: '/wishlist', cta: 'View wishlist' },
]

const closed = ['cancelled', 'declined', 'completed']

// Customer actions on one order: cancel before dispatch, or ask for a return inside the return window.
function OrderActions({ order, onDone }) {
  const [mode, setMode] = useState(null)
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const canCancel = canBuyerCancel(order.status)
  const canReturn = canBuyerReturn(order, STORE.returnWindowDays)
  if (!canCancel && !canReturn) return null

  const submit = async (e) => {
    e.preventDefault()
    if (!reason.trim()) return setError('Please tell us why.')
    setBusy(true)
    setError('')
    try {
      if (mode === 'cancel') await cancelMyOrder(order.id, reason.trim())
      else await requestReturn(order.id, reason.trim())
      onDone()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  if (!mode) {
    return (
      <div className="request-item__actions">
        {canCancel && <button type="button" className="link-btn small" onClick={() => setMode('cancel')}>Cancel order</button>}
        {canReturn && <button type="button" className="link-btn small" onClick={() => setMode('return')}>Request a return</button>}
      </div>
    )
  }
  return (
    <form className="request-item__actions" onSubmit={submit}>
      <label className="field"><span>{mode === 'cancel' ? 'Why are you cancelling?' : 'Why are you returning it?'}</span><input value={reason} onChange={(e) => setReason(e.target.value)} required /></label>
      {error && <p className="form__error" role="alert">{error}</p>}
      <div className="request-item__actions">
        <button type="submit" className="btn btn--small" disabled={busy}>{busy ? 'Sending…' : 'Confirm'}</button>
        <button type="button" className="link-btn small" onClick={() => setMode(null)}>Back</button>
      </div>
    </form>
  )
}

export default function Account() {
  useDocumentTitle('My account')
  const [version, setVersion] = useState(0)
  const { user, loading: authLoading, signOut: endSession } = useAuth()
  const requests = useAsync(() => (features.custom ? getPerfumeRequests() : Promise.resolve([])), [version])
  const orders = useAsync(() => (useBackend && !user ? Promise.resolve([]) : getMyOrders()), [version, user?.id])
  const refresh = () => setVersion((v) => v + 1)

  return (
    <>
      <PageHero title="My account" subtitle="Manage your details, orders and saved fragrances." crumbs={[{ label: 'Account' }]} />
      <div className="container section section--tight">
        <div className="grid grid--cards">
          {cards.map((c, i) => (
            <Reveal key={c.title} delay={i * 90} className="card value">
              <Icon name={c.icon} size={28} strokeWidth={1.25} />
              <h3>{c.title}</h3>
              <p className="muted">{c.text}</p>
              {c.to && <Link to={c.to} className="btn btn--small">{c.cta}</Link>}
            </Reveal>
          ))}
        </div>

        <div className="section__head section__head--left account__requests-head">
          <h2>My orders</h2>
          <p className="muted">{useBackend ? 'Orders placed with your account.' : 'Orders placed from this device.'}</p>
        </div>
        {useBackend && authLoading ? (
          <div className="skeleton" style={{ height: 120 }} />
        ) : useBackend && !user ? (
          <div className="empty">
            <Icon name="bag" size={40} strokeWidth={1} />
            <p>Sign in to see your orders.</p>
            <Link to="/sign-in" className="btn">Sign in</Link>
            <Link to="/track-order" className="link-btn small">Track a guest order</Link>
          </div>
        ) : orders.loading ? (
          <div className="skeleton" style={{ height: 120 }} />
        ) : !orders.data?.length ? (
          <div className="empty">
            <Icon name="bag" size={40} strokeWidth={1} />
            <p>No orders yet.</p>
            <Link to="/shop" className="btn">Shop perfumes</Link>
          </div>
        ) : (
          <ul className="requests">
            {orders.data.map((o) => (
              <li key={o.id} className="request-item">
                <div className="request-item__main">
                  <span className="request-item__id">{o.id} · {fmtDate(o.createdAt)}</span>
                  <h3>{o.items.map((i) => `${i.name}${i.qty > 1 ? ` ×${i.qty}` : ''}`).join(', ')}</h3>
                  <p className="small muted">{o.items.reduce((n, i) => n + i.qty, 0)} item(s) · {formatPrice(o.total)} · {o.payment === 'card' ? 'Card' : 'Cash on delivery'}</p>
                </div>
                <div className="request-item__side">
                  <StatusBadge status={o.status} />
                  <Link to={`/track-order?id=${encodeURIComponent(o.id)}`} className="small request-item__link">Track</Link>
                  <OrderActions order={o} onDone={refresh} />
                </div>
              </li>
            ))}
          </ul>
        )}

        {features.custom && <>
        <div className="section__head section__head--left account__requests-head">
          <h2>My perfume requests</h2>
          <p className="muted">Custom perfumes you&apos;ve asked us to source or make.</p>
        </div>
        {requests.loading ? (
          <div className="skeleton" style={{ height: 120 }} />
        ) : !requests.data?.length ? (
          <div className="empty">
            <Icon name="drop" size={40} strokeWidth={1} />
            <p>You haven&apos;t requested a custom perfume yet.</p>
            <Link to="/custom?mode=request" className="btn">Request a perfume</Link>
          </div>
        ) : (
          <ul className="requests">
            {requests.data.map((r) => (
              <li key={r.id} className="request-item request-item--stack">
                <div className="request-item__row">
                  <div className="request-item__main">
                    <span className="request-item__id">{r.id} · {fmtDate(r.createdAt)}</span>
                    <h3>{r.perfumeName}{r.brand && <span> · {r.brand}</span>}</h3>
                    <p className="small muted">{r.size} · Qty {r.quantity} · {r.budget}</p>
                    {r.website && <a href={r.website} target="_blank" rel="noreferrer" className="small request-item__link">{r.website}</a>}
                  </div>
                  <div className="request-item__side">
                    <StatusBadge status={r.status} />
                    {!closed.includes(r.status) && r.status !== 'in_production' && (
                      <button type="button" className="link-btn small" onClick={async () => { await cancelPerfumeRequest(r.id); refresh() }}>Cancel request</button>
                    )}
                  </div>
                </div>
                {r.quotePrice != null && (
                  <div className="request-item__reply">
                    <span className="eyebrow">Our quote</span>
                    <p className="request-item__quote">Best price: <strong>{formatPrice(r.quotePrice)}</strong>{r.quantity > 1 && <small className="muted"> per bottle</small>}</p>
                    {r.status === 'quoted' && (
                      <div className="request-item__actions">
                        <button type="button" className="btn btn--small" onClick={async () => { await acceptPerfumeQuote(r.id); refresh() }}>Accept quote</button>
                        <button type="button" className="btn btn--outline btn--small" onClick={async () => { await cancelPerfumeRequest(r.id); refresh() }}>Decline</button>
                      </div>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        </>}

        {useBackend && user ? (
          <p className="center section__cta">
            <span className="muted small">Signed in as {user.email}</span>{' '}
            <button type="button" className="link-btn" onClick={async () => { await endSession(); setVersion((v) => v + 1) }}>Sign out</button>
          </p>
        ) : (
          <p className="center section__cta"><Link to="/sign-in" className="link-btn">Sign in / switch account</Link></p>
        )}
      </div>
    </>
  )
}
