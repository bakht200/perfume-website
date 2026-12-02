import { Link, useOutletContext } from 'react-router-dom'
import { useState } from 'react'
import Icon from '../../components/ui/Icon'
import StatusBadge from '../../components/ui/StatusBadge'
import { formatPrice, useAsync } from '../../lib/useAsync'
import { useDocumentTitle } from '../../lib/useDocumentTitle'
import { ORDER_STATUSES } from '../../lib/statuses'
import { features } from '../../lib/features'
import { getDashboardStats, seedDemoData } from '../../services/adminService'
import { useBackend } from '../../lib/backend'
import { Empty, PageHead, Skeleton, fmtDate } from '../ui'

export default function Dashboard() {
  useDocumentTitle('Admin dashboard')
  const { showToast } = useOutletContext()
  const [v, setV] = useState(0)
  const { data: s, loading } = useAsync(() => getDashboardStats(), [v])

  const loadDemo = async () => {
    await seedDemoData()
    showToast('Demo orders and custom requests added')
    setV((n) => n + 1)
  }

  if (loading && !s) return <><PageHead title="Dashboard" /><Skeleton rows={6} /></>

  const max = Math.max(...s.days.map((d) => d.total), 1)
  const stats = [
    { icon: 'sparkle', label: 'Revenue', value: formatPrice(s.revenue), hint: 'excl. cancelled orders', to: '/admin/orders' },
    { icon: 'bag', label: 'Orders', value: s.orderCount, hint: `${s.pendingOrders} pending`, to: '/admin/orders', alert: s.pendingOrders > 0 },
    features.custom && { icon: 'drop', label: 'Custom requests', value: s.requestCount, hint: `${s.newRequests} need a quote`, to: '/admin/requests', alert: s.newRequests > 0 },
    { icon: 'box', label: 'Products', value: s.productCount, hint: `${s.activeProducts} live on site`, to: '/admin/products' },
  ].filter(Boolean)

  return (
    <>
      <PageHead title="Dashboard" sub="A snapshot of your store.">
        <Link to="/admin/products/new" className="btn btn--small"><Icon name="plus" size={14} /> Add product</Link>
      </PageHead>

      {s.empty && (
        <div className="a-banner">
          <div><strong>No orders yet.</strong>{useBackend ? ' Orders will appear here as customers check out.' : ' Place a test order on the storefront, or load demo data to see the dashboard in action.'}</div>
          {!useBackend && <button type="button" className="btn btn--outline btn--small" onClick={loadDemo}>Load demo data</button>}
        </div>
      )}

      <div className="a-stats">
        {stats.map((st) => (
          <Link key={st.label} to={st.to} className={`a-stat ${st.alert ? 'is-alert' : ''}`}>
            <span className="a-stat__icon"><Icon name={st.icon} size={20} strokeWidth={1.4} /></span>
            <span className="a-stat__label">{st.label}</span>
            <strong>{st.value}</strong>
            <small>{st.hint}</small>
          </Link>
        ))}
      </div>

      <div className="a-grid a-grid--2">
        <section className="a-card">
          <h2>Revenue · last 7 days</h2>
          <div className="a-chart" role="img" aria-label="Revenue per day for the last 7 days">
            {s.days.map((d) => (
              <div key={d.key} className="a-chart__col" title={`${d.label}: ${formatPrice(d.total)} (${d.count} orders)`}>
                <span className="a-chart__val">{d.total ? `$${Math.round(d.total)}` : ''}</span>
                <span className="a-chart__bar" style={{ height: `${Math.max(d.total / max * 100, d.total ? 6 : 2)}%` }} />
                <span className="a-chart__lbl">{d.label}</span>
              </div>
            ))}
          </div>
        </section>
        <section className="a-card">
          <h2>Orders by status</h2>
          <ul className="a-bars">
            {ORDER_STATUSES.map((st) => {
              const n = s.byStatus[st.id] ?? 0
              return (
                <li key={st.id}>
                  <span>{st.label}</span>
                  <div className="a-bars__track"><i className={`a-bars__fill status--${st.id}`} style={{ width: `${s.orderCount ? (n / s.orderCount) * 100 : 0}%` }} /></div>
                  <b>{n}</b>
                </li>
              )
            })}
          </ul>
        </section>
      </div>

      <div className={features.custom ? 'a-grid a-grid--2' : 'a-grid'}>
        <section className="a-card">
          <div className="a-card__head"><h2>Recent orders</h2><Link to="/admin/orders" className="link-btn small">View all</Link></div>
          {s.recentOrders.length ? (
            <ul className="a-list">
              {s.recentOrders.map((o) => (
                <li key={o.id}>
                  <Link to={`/admin/orders/${o.id}`} className="a-list__row">
                    <span><strong>{o.id}</strong><small>{o.customer.name} · {fmtDate(o.createdAt)}</small></span>
                    <span className="a-list__end"><b>{formatPrice(o.total)}</b><StatusBadge status={o.status} /></span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <Empty icon="bag" text="No orders yet." />}
        </section>
        {features.custom && <section className="a-card">
          <div className="a-card__head"><h2>Custom requests</h2><Link to="/admin/requests" className="link-btn small">View all</Link></div>
          {s.recentRequests.length ? (
            <ul className="a-list">
              {s.recentRequests.map((r) => (
                <li key={r.id}>
                  <Link to={`/admin/requests/${r.id}`} className="a-list__row">
                    <span><strong>{r.perfumeName}</strong><small>{r.name} · {fmtDate(r.createdAt)}</small></span>
                    <StatusBadge status={r.status} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : <Empty icon="drop" text="No requests yet." />}
        </section>}
      </div>

      <div className="a-grid a-grid--2">
        <section className="a-card">
          <h2>Top sellers</h2>
          {s.topProducts.length ? (
            <ul className="a-list">
              {s.topProducts.map((p) => (
                <li key={p.name} className="a-list__row"><span><strong>{p.name}</strong><small>{p.qty} sold</small></span><b>{formatPrice(p.revenue)}</b></li>
              ))}
            </ul>
          ) : <Empty icon="star" text="Sales will appear here." />}
        </section>
        <section className="a-card">
          <div className="a-card__head"><h2>Low stock</h2><Link to="/admin/products" className="link-btn small">Manage</Link></div>
          {s.lowStock.length ? (
            <ul className="a-list">
              {s.lowStock.map((p) => (
                <li key={p.id}><Link to={`/admin/products/${p.id}`} className="a-list__row"><span><strong>{p.name}</strong><small>{p.size}</small></span><b className={p.stock === 0 ? 'a-danger' : ''}>{p.stock === 0 ? 'Sold out' : `${p.stock} left`}</b></Link></li>
              ))}
            </ul>
          ) : <Empty icon="check" text="All products are well stocked." />}
        </section>
      </div>
    </>
  )
}
