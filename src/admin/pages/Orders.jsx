import { useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../../components/ui/Icon'
import StatusBadge from '../../components/ui/StatusBadge'
import { formatPrice, useAsync } from '../../lib/useAsync'
import { useDocumentTitle } from '../../lib/useDocumentTitle'
import { ORDER_STATUSES } from '../../lib/statuses'
import { getOrders, isCustomOrder, needsReceipt } from '../../services/orderService'
import { features } from '../../lib/features'
import { Empty, Filters, PageHead, Skeleton, fmtDateTime } from '../ui'

export default function Orders() {
  useDocumentTitle('Orders · Admin')
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')
  const { data, loading } = useAsync(() => getOrders(), [])
  const [selected, setSelected] = useState(() => new Set())
  const toggle = (id) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })

  const all = data ?? []
  const waiting = all.filter(needsReceipt)
  const list = all.filter((o) => {
    if (filter === 'custom') { if (!isCustomOrder(o)) return false } else if (filter !== 'all' && o.status !== filter) return false
    if (!query) return true
    return `${o.id} ${o.customer.name} ${o.customer.email}`.toLowerCase().includes(query.toLowerCase())
  })

  return (
    <>
      <PageHead title="Orders" sub="Track and fulfil customer orders." />
      <div className="a-toolbar">
        <label className="a-search"><Icon name="search" size={16} /><input type="search" placeholder="Search order, name or email" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search orders" /></label>
        <Filters value={filter} onChange={setFilter} items={[
          { id: 'all', label: 'All', count: all.length },
          ...ORDER_STATUSES.map((s) => ({ id: s.id, label: s.label, count: all.filter((o) => o.status === s.id).length })),
          features.custom && { id: 'custom', label: 'With custom blend', count: all.filter(isCustomOrder).length },
        ].filter(Boolean)} />
      </div>

      {all.length > 0 && (
        <div className="a-selbar" role="group" aria-label="Receipts">
          <span className="a-selbar__count">{selected.size ? `${selected.size} selected` : 'Select orders to print their receipts'}</span>
          <button type="button" className="link-btn small" onClick={() => setSelected(new Set(list.map((o) => o.id)))} disabled={!list.length}>Select all shown ({list.length})</button>
          <button type="button" className="link-btn small" onClick={() => setSelected(new Set(waiting.map((o) => o.id)))} disabled={!waiting.length}>Select orders needing a receipt ({waiting.length})</button>
          {selected.size > 0 && <button type="button" className="link-btn small" onClick={() => setSelected(new Set())}>Clear</button>}
          <span className="a-selbar__spacer" />
          {selected.size > 0 && (
            <>
              <Link to={`/admin/receipts?ids=${[...selected].map(encodeURIComponent).join(',')}&type=slip`} className="btn btn--outline btn--small">Packing slips</Link>
              <Link to={`/admin/receipts?ids=${[...selected].map(encodeURIComponent).join(',')}${selected.size > 1 ? '&layout=compact' : ''}`} className="btn btn--small"><Icon name="printer" size={14} /> Print receipts ({selected.size})</Link>
            </>
          )}
        </div>
      )}

      {loading && !data ? <Skeleton rows={6} /> : !list.length ? (
        <div className="a-card"><Empty icon="bag" text={all.length ? 'No orders match your filters.' : 'No orders yet. They will appear here as customers check out.'} /></div>
      ) : (
        <div className="a-card a-card--flush">
          <table className="a-table">
            <thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Status</th><th><span className="sr-only">Open</span></th></tr></thead>
            <tbody>
              {list.map((o) => (
                <tr key={o.id}>
                  <td data-label="Order">
                    <span className="a-ordercell">
                      <input type="checkbox" className="a-check" checked={selected.has(o.id)} onChange={() => toggle(o.id)} aria-label={`Select order ${o.id}`} />
                      <span>
                        <Link to={`/admin/orders/${o.id}`} className="a-strong">{o.id}</Link>
                        {o.receiptPrintedAt && <span className="a-tag" title={`Receipt printed ${fmtDateTime(o.receiptPrintedAt)}`}>Receipt printed</span>}
                        <small>{fmtDateTime(o.createdAt)}</small>
                      </span>
                    </span>
                  </td>
                  <td data-label="Customer"><strong>{o.customer.name}</strong><small>{o.customer.city}</small></td>
                  <td data-label="Items">{o.items.reduce((n, i) => n + i.qty, 0)}{isCustomOrder(o) && <span className="a-tag">Custom</span>}</td>
                  <td data-label="Total"><strong>{formatPrice(o.total)}</strong><small>{o.payment === 'card' ? 'Card' : 'COD'}</small></td>
                  <td data-label="Status"><StatusBadge status={o.status} /></td>
                  <td className="a-actions"><Link to={`/admin/orders/${o.id}`} className="a-iconbtn" aria-label={`Open order ${o.id}`}><Icon name="arrow" size={17} /></Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
