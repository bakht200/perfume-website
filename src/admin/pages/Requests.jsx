import { useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../../components/ui/Icon'
import StatusBadge from '../../components/ui/StatusBadge'
import { formatPrice, useAsync } from '../../lib/useAsync'
import { useDocumentTitle } from '../../lib/useDocumentTitle'
import { REQUEST_STATUSES } from '../../lib/statuses'
import { getPerfumeRequests } from '../../services/customService'
import { Empty, Filters, PageHead, Skeleton, fmtDateTime } from '../ui'

export default function Requests() {
  useDocumentTitle('Custom requests · Admin')
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')
  const { data, loading } = useAsync(() => getPerfumeRequests(), [])

  const all = data ?? []
  const list = all.filter((r) => {
    if (filter !== 'all' && r.status !== filter) return false
    return !query || `${r.id} ${r.perfumeName} ${r.brand} ${r.name} ${r.email}`.toLowerCase().includes(query.toLowerCase())
  })

  return (
    <>
      <PageHead title="Custom requests" sub="Perfumes customers asked you to source or make. Send a quote and track progress." />
      <div className="a-toolbar">
        <label className="a-search"><Icon name="search" size={16} /><input type="search" placeholder="Search perfume, brand or customer" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search requests" /></label>
        <Filters value={filter} onChange={setFilter} items={[
          { id: 'all', label: 'All', count: all.length },
          ...REQUEST_STATUSES.map((s) => ({ id: s.id, label: s.label, count: all.filter((r) => r.status === s.id).length })),
        ]} />
      </div>

      {loading && !data ? <Skeleton rows={5} /> : !list.length ? (
        <div className="a-card"><Empty icon="drop" text={all.length ? 'No requests match your filters.' : 'No requests yet. They appear here when customers use “Request a perfume”.'} /></div>
      ) : (
        <div className="a-card a-card--flush">
          <table className="a-table">
            <thead><tr><th>Request</th><th>Perfume</th><th>Customer</th><th>Budget</th><th>Quote</th><th>Status</th><th><span className="sr-only">Open</span></th></tr></thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.id}>
                  <td data-label="Request"><Link to={`/admin/requests/${r.id}`} className="a-strong">{r.id}</Link><small>{fmtDateTime(r.createdAt)}</small></td>
                  <td data-label="Perfume"><strong>{r.perfumeName}</strong><small>{r.brand || '—'} · {r.size} × {r.quantity}</small></td>
                  <td data-label="Customer"><strong>{r.name}</strong><small>{r.email}</small></td>
                  <td data-label="Budget">{r.budget}</td>
                  <td data-label="Quote">{r.quotePrice != null ? <strong>{formatPrice(r.quotePrice)}</strong> : <span className="muted">—</span>}</td>
                  <td data-label="Status"><StatusBadge status={r.status} /></td>
                  <td className="a-actions"><Link to={`/admin/requests/${r.id}`} className="a-iconbtn" aria-label={`Open request ${r.id}`}><Icon name="arrow" size={17} /></Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
