import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../../components/ui/Icon'
import StatusBadge from '../../components/ui/StatusBadge'
import { downloadCsv } from '../../lib/download'
import { STORE } from '../../lib/store'
import {
  addDays, buildHistory, buildReport, changeVs, customRange, dateKey, historyToCsv, ordersToCsv, periodRange, rangeLabel, shiftRange,
} from '../../lib/reports'
import { formatPrice, useAsync } from '../../lib/useAsync'
import { useDocumentTitle } from '../../lib/useDocumentTitle'
import { getOrders } from '../../services/orderService'
import { Empty, Filters, PageHead, Skeleton, fmtDateTime } from '../ui'

const KINDS = [
  { id: 'week', label: 'Weekly' },
  { id: 'month', label: 'Monthly' },
  { id: 'custom', label: 'Custom' },
]
const ORDER_ROWS = 25
const short = (n) => formatPrice(n)
const pct = (n) => `${Math.abs(Math.round(n * 100))}%`

function Delta({ value }) {
  if (value == null) return null
  if (Math.abs(value) < 0.005) return <small className="a-delta">No change vs previous period</small>
  const up = value > 0
  return (
    <small className={`a-delta ${up ? 'is-up' : 'is-down'}`}>
      <span aria-hidden="true">{up ? '▲' : '▼'}</span> {pct(value)} <span className="sr-only">{up ? 'up' : 'down'}</span> vs previous period
    </small>
  )
}

function Stat({ label, value, hint, delta }) {
  return (
    <div className="a-stat a-stat--static">
      <span className="a-stat__label">{label}</span>
      <strong>{value}</strong>
      {hint && <small>{hint}</small>}
      {delta !== undefined && <Delta value={delta} />}
    </div>
  )
}

export default function Reports() {
  useDocumentTitle('Reports · Admin')
  const { data, loading } = useAsync(() => getOrders(), [])
  const [now] = useState(() => new Date())
  const [kind, setKind] = useState('week')
  const [range, setRange] = useState(() => periodRange('week'))
  const [custom, setCustom] = useState(() => ({ from: dateKey(addDays(new Date(), -29)), to: dateKey(new Date()) }))
  const [customError, setCustomError] = useState('')

  const orders = useMemo(() => data ?? [], [data])
  const report = useMemo(() => buildReport(orders, range), [orders, range])
  const previous = useMemo(() => buildReport(orders, shiftRange(kind, range, -1)), [orders, range, kind])
  const historyKind = kind === 'custom' ? 'month' : kind
  const history = useMemo(() => buildHistory(orders, historyKind, 12, now), [orders, historyKind, now])

  const pick = (k) => {
    setKind(k)
    setCustomError('')
    setRange(k === 'custom' ? customRange(custom.from, custom.to) ?? periodRange('month', now) : periodRange(k, now))
  }
  const step = (dir) => setRange((r) => shiftRange(kind, r, dir))
  const nextStart = shiftRange(kind, range, 1).from
  const canGoNext = nextStart <= now
  const onCustom = (key, value) => {
    const next = { ...custom, [key]: value }
    setCustom(next)
    const r = customRange(next.from, next.to)
    if (!r) return setCustomError('Choose a valid start and end date (the end cannot be before the start).')
    setCustomError('')
    setRange(r)
  }
  const openPeriod = (row) => {
    setKind(row.kind)
    setRange(row.range)
  }

  const label = rangeLabel(kind, range)
  const lastDay = dateKey(addDays(range.to, -1))
  const maxSales = Math.max(...report.buckets.map((b) => b.sales), 1)
  const many = report.buckets.length > 14
  const labelEvery = Math.ceil(report.buckets.length / 14)
  const orderRows = report.orders.slice(0, ORDER_ROWS)

  return (
    <>
      <PageHead title="Reports" sub="Weekly and monthly sales records.">
        <button type="button" className="btn btn--outline btn--small no-print" onClick={() => window.print()}><Icon name="printer" size={14} /> Print report</button>
        <button type="button" className="btn btn--small no-print" disabled={!report.orders.length} onClick={() => downloadCsv(`orders-${dateKey(range.from)}_to_${lastDay}.csv`, ordersToCsv(report.orders))}>
          <Icon name="download" size={14} /> Download orders (CSV)
        </button>
      </PageHead>

      <div className="print-only a-printhead">
        <h2>{STORE.name} — {KINDS.find((k) => k.id === kind).label} sales report</h2>
        <p>{label} · generated {fmtDateTime(now.toISOString())}</p>
      </div>

      <div className="a-toolbar no-print">
        <Filters value={kind} onChange={pick} items={KINDS} />
        {kind === 'custom' ? (
          <div className="a-range">
            <label>From <input type="date" value={custom.from} max={custom.to} onChange={(e) => onCustom('from', e.target.value)} /></label>
            <label>To <input type="date" value={custom.to} min={custom.from} onChange={(e) => onCustom('to', e.target.value)} /></label>
          </div>
        ) : (
          <div className="a-period" role="group" aria-label="Report period">
            <button type="button" className="a-iconbtn" onClick={() => step(-1)} aria-label={`Previous ${kind}`}><Icon name="arrow-left" size={16} /></button>
            <strong aria-live="polite">{label}</strong>
            <button type="button" className="a-iconbtn" onClick={() => step(1)} disabled={!canGoNext} aria-label={`Next ${kind}`}><Icon name="arrow" size={16} /></button>
            <button type="button" className="link-btn small" onClick={() => setRange(periodRange(kind, now))}>{kind === 'week' ? 'This week' : 'This month'}</button>
          </div>
        )}
      </div>
      {customError && <p className="form__error no-print" role="alert">{customError}</p>}

      {loading && !data ? <Skeleton rows={8} /> : (
        <>
          <h2 className="a-period-title">{label}</h2>
          <div className="a-stats">
            <Stat label="Orders" value={report.count} hint={`${report.units} units sold`} delta={changeVs(report.count, previous.count)} />
            <Stat label="Net sales" value={formatPrice(report.net)} hint={`Gross ${formatPrice(report.gross)}${report.refunded ? ` − refunded ${formatPrice(report.refunded)}` : ''}`} delta={changeVs(report.net, previous.net)} />
            <Stat label="Delivered" value={formatPrice(report.delivered.amount)} hint={`${report.delivered.count} order${report.delivered.count === 1 ? '' : 's'}`} />
            <Stat label="In progress" value={formatPrice(report.inProgress.amount)} hint={`${report.inProgress.count} not delivered yet`} />
            <Stat label="Average order" value={formatPrice(report.avgOrder)} hint={`${report.activeCount} active order${report.activeCount === 1 ? '' : 's'}`} />
            <Stat label="Cancelled / returned" value={report.lost.count} hint={`${Math.round(report.lost.rate * 100)}% of orders · ${formatPrice(report.lost.amount)}`} />
            <Stat label="COD to collect" value={formatPrice(report.cod.toCollect)} hint="Cash with the courier" />
            <Stat label="COD collected" value={formatPrice(report.cod.collected)} hint="Delivered cash orders" />
          </div>

          {!report.count ? (
            <div className="a-card"><Empty icon="sparkle" text={`No orders were placed ${kind === 'custom' ? 'in this period' : `this ${kind}`}.`} /></div>
          ) : (
            <>
              <div className="a-grid a-grid--2">
                <section className="a-card">
                  <h2>Sales per {report.buckets.length > 35 ? 'week' : 'day'}</h2>
                  <div className={`a-chart ${many ? 'a-chart--dense' : ''}`} style={{ gridTemplateColumns: `repeat(${report.buckets.length}, minmax(0, 1fr))` }} role="img" aria-label={`Sales for ${label}`}>
                    {report.buckets.map((b, i) => (
                      <div key={b.key} className="a-chart__col" title={`${b.label}: ${formatPrice(b.sales)} (${b.orders} order${b.orders === 1 ? '' : 's'})`}>
                        <span className="a-chart__val">{!many && b.sales ? short(b.sales) : ''}</span>
                        <span className="a-chart__bar" style={{ height: `${Math.max((b.sales / maxSales) * 100, b.sales ? 6 : 2)}%` }} />
                        <span className="a-chart__lbl">{i % labelEvery === 0 ? b.label : ''}</span>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="a-card">
                  <h2>Orders by status</h2>
                  <table className="a-mini">
                    <thead><tr><th>Status</th><th className="a-r">Orders</th><th className="a-r">Value</th></tr></thead>
                    <tbody>
                      {report.byStatus.map((s) => (
                        <tr key={s.status}><td><StatusBadge status={s.status} /></td><td className="a-r">{s.count}</td><td className="a-r">{formatPrice(s.amount)}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </section>
              </div>

              <div className="a-grid a-grid--2">
                <section className="a-card">
                  <h2>Top products</h2>
                  {report.topProducts.length ? (
                    <table className="a-mini">
                      <thead><tr><th>Perfume</th><th className="a-r">Sold</th><th className="a-r">Sales</th></tr></thead>
                      <tbody>{report.topProducts.map((p) => <tr key={p.name}><td>{p.name}</td><td className="a-r">{p.qty}</td><td className="a-r">{formatPrice(p.revenue)}</td></tr>)}</tbody>
                    </table>
                  ) : <Empty icon="star" text="No sales yet." />}
                </section>
                <section className="a-card">
                  <h2>Cities &amp; payment</h2>
                  <table className="a-mini">
                    <thead><tr><th>City</th><th className="a-r">Orders</th><th className="a-r">Sales</th></tr></thead>
                    <tbody>{report.byCity.slice(0, 6).map((c) => <tr key={c.city}><td>{c.city}</td><td className="a-r">{c.count}</td><td className="a-r">{formatPrice(c.amount)}</td></tr>)}</tbody>
                  </table>
                  <table className="a-mini a-mini--gap">
                    <thead><tr><th>Payment</th><th className="a-r">Orders</th><th className="a-r">Sales</th></tr></thead>
                    <tbody>{report.byPayment.map((p) => <tr key={p.method}><td>{p.method === 'card' ? 'Card' : 'Cash on delivery'}</td><td className="a-r">{p.count}</td><td className="a-r">{formatPrice(p.amount)}</td></tr>)}</tbody>
                  </table>
                </section>
              </div>

              <section className="a-card a-card--flush a-section">
                <div className="a-card__head a-card__head--pad">
                  <h2>Orders in this period</h2>
                  <span className="muted small">{report.orders.length > ORDER_ROWS ? `Showing ${ORDER_ROWS} of ${report.orders.length} — download the CSV for all` : `${report.orders.length} order${report.orders.length === 1 ? '' : 's'}`}</span>
                </div>
                <table className="a-table">
                  <thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Status</th></tr></thead>
                  <tbody>
                    {orderRows.map((o) => (
                      <tr key={o.id}>
                        <td data-label="Order"><Link to={`/admin/orders/${o.id}`} className="a-strong">{o.id}</Link><small>{fmtDateTime(o.createdAt)}</small></td>
                        <td data-label="Customer"><strong>{o.customer.name}</strong><small>{o.customer.city}</small></td>
                        <td data-label="Total"><strong>{formatPrice(o.total)}</strong><small>{(o.payment ?? o.customer.payment) === 'card' ? 'Card' : 'COD'}</small></td>
                        <td data-label="Status"><StatusBadge status={o.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            </>
          )}

          <section className="a-card a-card--flush a-section" aria-label={`${historyKind === 'week' ? 'Weekly' : 'Monthly'} record`}>
            <div className="a-card__head a-card__head--pad">
              <h2>{historyKind === 'week' ? 'Weekly' : 'Monthly'} record</h2>
              <button type="button" className="link-btn small no-print" onClick={() => downloadCsv(`${historyKind === 'week' ? 'weekly' : 'monthly'}-record.csv`, historyToCsv(history))}>
                <Icon name="download" size={14} /> Download CSV
              </button>
            </div>
            <table className="a-table a-table--record">
              <thead><tr><th>{historyKind === 'week' ? 'Week' : 'Month'}</th><th className="a-r">Orders</th><th className="a-r">Net sales</th><th className="a-r">Delivered</th><th className="a-r">Cancelled</th><th className="a-r">COD collected</th><th><span className="sr-only">Open</span></th></tr></thead>
              <tbody>
                {history.map((h) => {
                  const current = h.range.from.getTime() === range.from.getTime() && h.range.to.getTime() === range.to.getTime()
                  return (
                    <tr key={h.label} className={current ? 'is-current' : ''}>
                      <td data-label={historyKind === 'week' ? 'Week' : 'Month'}><strong>{h.label}</strong></td>
                      <td data-label="Orders" className="a-r">{h.orders}</td>
                      <td data-label="Net sales" className="a-r"><strong>{formatPrice(h.net)}</strong></td>
                      <td data-label="Delivered" className="a-r">{formatPrice(h.delivered)}</td>
                      <td data-label="Cancelled" className="a-r">{h.lost}</td>
                      <td data-label="COD collected" className="a-r">{formatPrice(h.codCollected)}</td>
                      <td className="a-actions no-print">{current ? <span className="a-tag">Viewing</span> : <button type="button" className="link-btn small" onClick={() => openPeriod(h)} aria-label={`Open ${h.label}`}>Open</button>}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </section>

          <p className="a-footnote">
            How numbers are counted: orders are grouped by the date they were placed. <b>Gross sales</b> exclude cancelled orders and parcels returned to the seller.
            <b> Net sales</b> = gross − refunds. <b>In progress</b> = not delivered yet. <b>COD to collect</b> = cash orders with the courier (dispatched or delivery failed);
            <b> COD collected</b> = cash orders marked delivered. Weeks run Monday to Sunday.
          </p>
        </>
      )}
    </>
  )
}