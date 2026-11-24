import { useState } from 'react'
import { useOutletContext, useParams } from 'react-router-dom'
import Icon from '../../components/ui/Icon'
import StatusBadge from '../../components/ui/StatusBadge'
import { formatPrice, useAsync } from '../../lib/useAsync'
import { useDocumentTitle } from '../../lib/useDocumentTitle'
import { REQUEST_STATUSES } from '../../lib/statuses'
import { getPerfumeRequest, updatePerfumeRequest } from '../../services/customService'
import { PageHead, Skeleton, fmtDateTime } from '../ui'

export default function RequestDetail() {
  const { id } = useParams()
  useDocumentTitle(`Request ${id} · Admin`)
  const [v, setV] = useState(0)
  const { data: r, loading } = useAsync(() => getPerfumeRequest(id), [id, v])

  if (loading && !r) return <><PageHead title={`Request ${id}`} /><Skeleton rows={8} /></>
  if (!r) return <PageHead title="Request not found" back={{ to: '/admin/requests', label: 'Custom requests' }} />
  // key remounts the quote form after each save so it picks up the stored values
  return <Detail key={`${r.id}-${v}`} r={r} reload={() => setV((n) => n + 1)} />
}

function Detail({ r, reload }) {
  const { showToast } = useOutletContext()
  const [status, setStatus] = useState(r.status)
  const [price, setPrice] = useState(r.quotePrice ?? '')

  const save = async (e) => {
    e.preventDefault()
    const hasPrice = price !== '' && !Number.isNaN(Number(price))
    const quote = hasPrice ? Number(price) : null
    // Setting a price on a new request moves it to "Quote sent" automatically.
    const nextStatus = status === 'received' && quote != null ? 'quoted' : status
    const priceChanged = quote !== (r.quotePrice ?? null)
    await updatePerfumeRequest(r.id, {
      status: nextStatus,
      quotePrice: quote,
      note: priceChanged && quote != null ? `Quote set to ${formatPrice(quote)}` : '',
    })
    showToast(nextStatus === 'quoted' && r.status !== 'quoted' ? 'Quote sent to customer' : 'Request updated')
    reload()
  }

  const total = price !== '' && !Number.isNaN(Number(price)) ? Number(price) * r.quantity : null

  return (
    <>
      <PageHead title={r.perfumeName} sub={`${r.id} · received ${fmtDateTime(r.createdAt)}`} back={{ to: '/admin/requests', label: 'Custom requests' }}>
        <StatusBadge status={r.status} />
      </PageHead>

      <div className="a-formgrid">
        <div className="a-stack">
          <section className="a-card">
            <h2>Request</h2>
            <dl className="a-dl">
              <div><dt>Perfume</dt><dd>{r.perfumeName}</dd></div>
              <div><dt>Brand</dt><dd>{r.brand || '—'}</dd></div>
              <div><dt>Website</dt><dd>{r.website ? <a href={r.website} target="_blank" rel="noreferrer" className="a-link">{r.website} <Icon name="external" size={12} /></a> : '—'}</dd></div>
              <div><dt>Size / Qty</dt><dd>{r.size} × {r.quantity}</dd></div>
              <div><dt>Budget</dt><dd>{r.budget}</dd></div>
              {r.notes && <div><dt>Notes</dt><dd>{r.notes}</dd></div>}
            </dl>
          </section>
          <section className="a-card">
            <h2>Customer</h2>
            <dl className="a-dl">
              <div><dt>Name</dt><dd>{r.name}</dd></div>
              <div><dt>Email</dt><dd><a href={`mailto:${r.email}`}>{r.email}</a></dd></div>
              <div><dt>Phone</dt><dd>{r.phone ? <a href={`tel:${r.phone}`}>{r.phone}</a> : '—'}</dd></div>
            </dl>
          </section>
          <section className="a-card">
            <h2>History</h2>
            <ol className="a-timeline">
              {[...(r.timeline ?? [])].reverse().map((t, i) => (
                <li key={i} className={i === 0 ? 'is-current' : ''}>
                  <StatusBadge status={t.status} /><span>{fmtDateTime(t.at)}</span>
                  {t.note && <p>{t.note}</p>}
                </li>
              ))}
            </ol>
          </section>
        </div>

        <form className="a-card form a-sticky" onSubmit={save}>
          <h2>Quote &amp; status</h2>
          <label className="field"><span>Our best price (per bottle, USD)</span><input type="number" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="e.g. 98" /></label>
          {total != null && r.quantity > 1 && <p className="small muted">Total for {r.quantity}: <strong>{formatPrice(total)}</strong></p>}
          <label className="field"><span>Status</span>
            <select value={status} onChange={(e) => setStatus(e.target.value)}>{REQUEST_STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select>
          </label>
          <p className="muted small">The customer sees the price and status on their Account page and can accept or decline the quote.</p>
          <button className="btn" type="submit">{status === 'received' && price !== '' ? 'Send quote' : 'Save'}</button>
        </form>
      </div>
    </>
  )
}
