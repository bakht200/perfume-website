// Sales reporting: weekly / monthly / custom periods, history records and CSV export.
// Pure functions over an array of orders, so they work on today's browser-storage orders and,
// later, on orders fetched from Supabase (normalise to the same shape in the service).
//
// Order shape used: { id, status, createdAt, total, subtotal, shipping, payment, customer:{ name, city, ... },
//                     items:[{ name, price, qty }], courier?, trackingNumber? }
//
// Definitions (shown to the admin under every report):
//  - Orders        every order placed in the period (by order date).
//  - Gross sales   value of orders that were not cancelled or returned to the seller.
//  - Refunded      value of orders already refunded.
//  - Net sales     gross sales − refunded.
//  - Delivered     value of orders marked delivered.
//  - In progress   value of orders not yet delivered (open, on the way, or delivery failed).
//  - COD to collect  cash-on-delivery orders currently with the courier.
//  - COD collected   cash-on-delivery orders that were delivered.

const DAY = 86400000
const pad = (n) => String(n).padStart(2, '0')
const money = (n) => Math.round((Number(n) || 0) * 100) / 100

/* ---------- dates (local time, weeks start on Monday) ---------- */
export const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
export const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
export const startOfWeek = (d) => addDays(startOfDay(d), -((d.getDay() + 6) % 7))
export const startOfMonth = (d) => new Date(d.getFullYear(), d.getMonth(), 1)
export const addMonths = (d, n) => new Date(d.getFullYear(), d.getMonth() + n, 1)
export const daysBetween = (a, b) => Math.round((b - a) / DAY)
export const dateKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const parseDateKey = (key) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key ?? '')
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null
}

const fmt = (d, opts) => d.toLocaleDateString('en-GB', opts)

// A range is { from, to } with `to` EXCLUSIVE (start of the next period).
export function periodRange(kind, anchor = new Date()) {
  if (kind === 'month') {
    const from = startOfMonth(anchor)
    return { from, to: addMonths(from, 1) }
  }
  const from = startOfWeek(anchor)
  return { from, to: addDays(from, 7) }
}

// Custom range from two inclusive date keys. Returns null if invalid.
export function customRange(fromKey, toKey) {
  const from = parseDateKey(fromKey)
  const last = parseDateKey(toKey)
  if (!from || !last || last < from) return null
  return { from, to: addDays(last, 1) }
}

export function shiftRange(kind, range, dir) {
  if (kind === 'month') {
    const from = addMonths(range.from, dir)
    return { from, to: addMonths(from, 1) }
  }
  const span = kind === 'week' ? 7 : daysBetween(range.from, range.to)
  const from = addDays(range.from, span * dir)
  return { from, to: addDays(from, span) }
}

export function rangeLabel(kind, range) {
  const last = addDays(range.to, -1)
  if (kind === 'month') return fmt(range.from, { month: 'long', year: 'numeric' })
  const sameYear = range.from.getFullYear() === last.getFullYear()
  const start = fmt(range.from, sameYear ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' })
  return `${start} – ${fmt(last, { day: 'numeric', month: 'short', year: 'numeric' })}`
}

/* ---------- status groups (old and new status names both work) ---------- */
export const GROUP_OF = {
  pending: 'open', confirmed: 'open', processing: 'open', packed: 'open',
  shipped: 'shipping', dispatched: 'shipping', out_for_delivery: 'shipping',
  delivered: 'delivered',
  delivery_failed: 'problem',
  cancelled: 'lost', returned_to_seller: 'lost',
  return_requested: 'returns', return_approved: 'returns', returned: 'returns',
  refunded: 'refunded',
}
export const groupOf = (status) => GROUP_OF[status] ?? 'open'

const paymentOf = (o) => o.payment ?? o.payment_method ?? o.customer?.payment ?? 'cod'
const cityOf = (o) => (o.customer?.city ?? o.ship_city ?? '').trim() || 'Unknown'

/* ---------- buckets for the chart ---------- */
export function buckets(range) {
  const days = daysBetween(range.from, range.to)
  const list = []
  if (days <= 35) {
    for (let i = 0; i < days; i += 1) {
      const from = addDays(range.from, i)
      list.push({
        key: dateKey(from), from, to: addDays(from, 1),
        label: days <= 7 ? fmt(from, { weekday: 'short' }) : String(from.getDate()),
      })
    }
  } else {
    for (let from = range.from; from < range.to; from = addDays(from, 7)) {
      list.push({ key: dateKey(from), from, to: addDays(from, 7), label: fmt(from, { day: 'numeric', month: 'short' }) })
    }
  }
  return list
}

/* ---------- the report ---------- */
export function buildReport(orders, range) {
  const inRange = orders
    .filter((o) => {
      const t = new Date(o.createdAt)
      return t >= range.from && t < range.to
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))

  const live = inRange.filter((o) => groupOf(o.status) !== 'lost')
  const sum = (list) => money(list.reduce((n, o) => n + (Number(o.total) || 0), 0))
  const inGroups = (...g) => inRange.filter((o) => g.includes(groupOf(o.status)))
  const bundle = (list) => ({ count: list.length, amount: sum(list) })

  const gross = sum(live)
  const refunded = bundle(inGroups('refunded'))
  const pending = inGroups('open', 'shipping', 'problem')
  const lost = bundle(inGroups('lost'))

  const byStatus = new Map()
  inRange.forEach((o) => {
    const row = byStatus.get(o.status) ?? { status: o.status, count: 0, amount: 0 }
    row.count += 1
    row.amount = money(row.amount + (Number(o.total) || 0))
    byStatus.set(o.status, row)
  })

  const tally = (keyFn, shape) => {
    const map = new Map()
    live.forEach((o) => {
      const k = keyFn(o)
      const row = map.get(k) ?? shape(k)
      row.count += 1
      row.amount = money(row.amount + (Number(o.total) || 0))
      map.set(k, row)
    })
    return [...map.values()].sort((a, b) => b.amount - a.amount)
  }

  const products = new Map()
  live.forEach((o) => (o.items ?? []).forEach((i) => {
    const row = products.get(i.name) ?? { name: i.name, qty: 0, revenue: 0 }
    row.qty += Number(i.qty) || 0
    row.revenue = money(row.revenue + (Number(i.price) || 0) * (Number(i.qty) || 0))
    products.set(i.name, row)
  }))

  const cod = (list) => list.filter((o) => paymentOf(o) === 'cod')

  return {
    range,
    orders: inRange,
    count: inRange.length,
    activeCount: live.length,
    units: live.reduce((n, o) => n + (o.items ?? []).reduce((m, i) => m + (Number(i.qty) || 0), 0), 0),
    gross,
    refunded: refunded.amount,
    net: money(gross - refunded.amount),
    avgOrder: live.length ? money(gross / live.length) : 0,
    shippingCharged: money(live.reduce((n, o) => n + (Number(o.shipping) || 0), 0)),
    delivered: bundle(inGroups('delivered')),
    inProgress: bundle(pending),
    returns: bundle(inGroups('returns')),
    refundedOrders: refunded.count,
    lost: { ...lost, rate: inRange.length ? lost.count / inRange.length : 0 },
    cod: {
      toCollect: sum(cod(inGroups('shipping', 'problem'))),
      collected: sum(cod(inGroups('delivered'))),
    },
    byStatus: [...byStatus.values()].sort((a, b) => b.count - a.count),
    byPayment: tally(paymentOf, (method) => ({ method, count: 0, amount: 0 })),
    byCity: tally(cityOf, (city) => ({ city, count: 0, amount: 0 })),
    topProducts: [...products.values()].sort((a, b) => b.qty - a.qty || b.revenue - a.revenue).slice(0, 10),
    buckets: buckets(range).map((b) => {
      const inBucket = inRange.filter((o) => {
        const t = new Date(o.createdAt)
        return t >= b.from && t < b.to
      })
      return {
        key: b.key, label: b.label,
        orders: inBucket.length,
        sales: sum(inBucket.filter((o) => groupOf(o.status) !== 'lost')),
      }
    }),
  }
}

// Relative change vs the previous period. null when there is nothing to compare with.
export function changeVs(current, previous) {
  if (!previous) return null
  return (current - previous) / previous
}

/* ---------- history ("weekly record" / "monthly record") ---------- */
// Newest first. kind: 'week' | 'month'. Includes the period containing `now`.
export function buildHistory(orders, kind, count = 12, now = new Date()) {
  const rows = []
  let range = periodRange(kind, now)
  for (let i = 0; i < count; i += 1) {
    const r = buildReport(orders, range)
    rows.push({
      kind, range, label: rangeLabel(kind, range),
      orders: r.count, gross: r.gross, refunded: r.refunded, net: r.net,
      delivered: r.delivered.amount, deliveredCount: r.delivered.count,
      lost: r.lost.count, codCollected: r.cod.collected,
    })
    range = shiftRange(kind, range, -1)
  }
  return rows
}

/* ---------- CSV ---------- */
// Cells starting with = + - @ are prefixed so spreadsheets never run them as formulas.
export function csvCell(value) {
  if (value == null) return ''
  let s = String(value)
  if (typeof value !== 'number' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

const toCsv = (header, rows) => [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n')
const stamp = (iso) => {
  const d = new Date(iso)
  return `${dateKey(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function ordersToCsv(orders) {
  const header = ['Order', 'Date', 'Customer', 'Phone', 'Email', 'City', 'Address', 'Items', 'Units', 'Subtotal', 'Shipping', 'Total', 'Payment', 'Status', 'Courier', 'Tracking']
  const rows = orders.map((o) => [
    o.id, stamp(o.createdAt), o.customer?.name ?? '', o.customer?.phone ?? '', o.customer?.email ?? '', cityOf(o), o.customer?.address ?? '',
    (o.items ?? []).map((i) => `${i.name} x${i.qty}`).join('; '),
    (o.items ?? []).reduce((n, i) => n + (Number(i.qty) || 0), 0),
    money(o.subtotal), money(o.shipping), money(o.total), paymentOf(o), o.status, o.courier ?? '', o.trackingNumber ?? o.tracking_number ?? '',
  ])
  return toCsv(header, rows)
}

export function historyToCsv(history) {
  const header = ['Period', 'Orders', 'Gross sales', 'Refunded', 'Net sales', 'Delivered', 'Delivered orders', 'Cancelled / returned to seller', 'COD collected']
  return toCsv(header, history.map((h) => [h.label, h.orders, h.gross, h.refunded, h.net, h.delivered, h.deliveredCount, h.lost, h.codCollected]))
}
