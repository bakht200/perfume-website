import { describe, expect, it } from 'vitest'
import {
  buildHistory, buildReport, changeVs, csvCell, customRange, dateKey, groupOf, historyToCsv, ordersToCsv,
  periodRange, rangeLabel, shiftRange, startOfWeek,
} from './reports'

const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).toISOString()
const order = (id, createdAt, status, total, extra = {}) => ({
  id, createdAt, status, total, subtotal: total, shipping: 0, payment: 'cod',
  customer: { name: 'Test', city: 'Lahore' },
  items: [{ name: 'Royal Oud', price: total, qty: 1 }],
  ...extra,
})

describe('periods', () => {
  it('weeks start on Monday', () => {
    expect(dateKey(startOfWeek(new Date(2026, 11, 2)))).toBe('2026-11-30') // Wed 2 Dec → Mon 30 Nov
    expect(dateKey(startOfWeek(new Date(2026, 11, 6)))).toBe('2026-11-30') // Sunday belongs to the same week
    expect(dateKey(startOfWeek(new Date(2026, 11, 7)))).toBe('2026-12-07') // Monday starts a new one
  })

  it('builds week and month ranges with an exclusive end', () => {
    const w = periodRange('week', new Date(2026, 11, 2))
    expect([dateKey(w.from), dateKey(w.to)]).toEqual(['2026-11-30', '2026-12-07'])
    const m = periodRange('month', new Date(2026, 11, 2))
    expect([dateKey(m.from), dateKey(m.to)]).toEqual(['2026-12-01', '2027-01-01'])
  })

  it('shifts across month and year boundaries', () => {
    const dec = periodRange('month', new Date(2026, 11, 15))
    expect(dateKey(shiftRange('month', dec, 1).from)).toBe('2027-01-01')
    expect(dateKey(shiftRange('month', periodRange('month', new Date(2027, 0, 5)), -1).from)).toBe('2026-12-01')
    const feb = periodRange('month', new Date(2027, 1, 10))
    expect(dateKey(feb.to)).toBe('2027-03-01')
  })

  it('shifts a custom range by its own length', () => {
    const r = customRange('2026-12-01', '2026-12-10')
    const prev = shiftRange('custom', r, -1)
    expect([dateKey(prev.from), dateKey(prev.to)]).toEqual(['2026-11-21', '2026-12-01'])
  })

  it('validates custom ranges', () => {
    expect(customRange('2026-12-10', '2026-12-01')).toBeNull()
    expect(customRange('nope', '2026-12-01')).toBeNull()
    expect(dateKey(customRange('2026-12-01', '2026-12-01').to)).toBe('2026-12-02')
  })

  it('labels periods', () => {
    expect(rangeLabel('month', periodRange('month', new Date(2026, 11, 2)))).toBe('December 2026')
    expect(rangeLabel('week', periodRange('week', new Date(2026, 11, 2)))).toBe('30 Nov – 6 Dec 2026')
  })
})

describe('status groups', () => {
  it('understands old and new status names', () => {
    expect(groupOf('processing')).toBe('open')
    expect(groupOf('shipped')).toBe('shipping')
    expect(groupOf('dispatched')).toBe('shipping')
    expect(groupOf('delivery_failed')).toBe('problem')
    expect(groupOf('returned_to_seller')).toBe('lost')
    expect(groupOf('refunded')).toBe('refunded')
    expect(groupOf('something_new')).toBe('open')
  })
})

describe('buildReport', () => {
  const week = periodRange('week', new Date(2026, 11, 2)) // 30 Nov – 6 Dec
  const orders = [
    order('A', at(2026, 11, 30), 'delivered', 100),
    order('B', at(2026, 12, 1), 'delivered', 200, { payment: 'card' }),
    order('C', at(2026, 12, 2), 'dispatched', 300),
    order('D', at(2026, 12, 3), 'pending', 50),
    order('E', at(2026, 12, 3), 'cancelled', 400),
    order('F', at(2026, 12, 4), 'refunded', 80),
    order('G', at(2026, 12, 4), 'delivery_failed', 60),
    order('H', at(2026, 12, 6, 23), 'returned_to_seller', 70),
    order('OUT-BEFORE', at(2026, 11, 29, 23), 'delivered', 999),
    order('OUT-AFTER', at(2026, 12, 7, 0), 'delivered', 999),
  ]
  const r = buildReport(orders, week)

  it('only counts orders inside the period (end exclusive)', () => {
    expect(r.count).toBe(8)
    expect(r.orders.map((o) => o.id)).not.toContain('OUT-BEFORE')
    expect(r.orders.map((o) => o.id)).not.toContain('OUT-AFTER')
  })

  it('computes sales figures', () => {
    expect(r.gross).toBe(790) // everything except cancelled E (400) and RTO H (70)
    expect(r.refunded).toBe(80)
    expect(r.net).toBe(710)
    expect(r.delivered).toEqual({ count: 2, amount: 300 })
    expect(r.inProgress).toEqual({ count: 3, amount: 410 }) // C + D + G
    expect(r.lost).toMatchObject({ count: 2, amount: 470 })
    expect(r.lost.rate).toBeCloseTo(0.25)
    expect(r.avgOrder).toBeCloseTo(790 / 6, 2)
    expect(r.activeCount).toBe(6)
  })

  it('tracks cash on delivery separately', () => {
    expect(r.cod.toCollect).toBe(360) // C dispatched (300) + G failed delivery (60)
    expect(r.cod.collected).toBe(100) // A delivered COD; B was a card order
  })

  it('breaks down by status, payment, city and product', () => {
    expect(r.byStatus.find((s) => s.status === 'delivered')).toEqual({ status: 'delivered', count: 2, amount: 300 })
    expect(r.byPayment.map((p) => p.method).sort()).toEqual(['card', 'cod'])
    expect(r.byCity).toEqual([{ city: 'Lahore', count: 6, amount: 790 }])
    expect(r.topProducts[0]).toMatchObject({ name: 'Royal Oud', qty: 6 })
    expect(r.units).toBe(6)
  })

  it('fills one chart bucket per day, excluding lost orders from sales', () => {
    expect(r.buckets).toHaveLength(7)
    expect(r.buckets.map((b) => b.sales)).toEqual([100, 200, 300, 50, 140, 0, 0])
    expect(r.buckets.reduce((n, b) => n + b.orders, 0)).toBe(8)
  })

  it('handles an empty period', () => {
    const empty = buildReport([], week)
    expect(empty).toMatchObject({ count: 0, gross: 0, net: 0, avgOrder: 0 })
    expect(empty.lost.rate).toBe(0)
  })

  it('uses weekly buckets for long custom ranges', () => {
    const long = buildReport([], customRange('2026-01-01', '2026-03-31'))
    expect(long.buckets.length).toBeLessThan(15)
  })

  it('works with database-style order rows', () => {
    const db = buildReport([{ id: 'X', createdAt: at(2026, 12, 2), status: 'delivered', total: '120.50', shipping: '0', payment_method: 'cod', ship_city: ' Karachi ', items: [] }], week)
    expect(db.gross).toBe(120.5)
    expect(db.byCity[0].city).toBe('Karachi')
    expect(db.cod.collected).toBe(120.5)
  })
})

describe('changeVs', () => {
  it('computes relative change and guards against zero', () => {
    expect(changeVs(150, 100)).toBe(0.5)
    expect(changeVs(50, 100)).toBe(-0.5)
    expect(changeVs(50, 0)).toBeNull()
    expect(changeVs(0, 0)).toBeNull()
  })
})

describe('buildHistory', () => {
  const orders = [
    order('N', at(2026, 11, 20), 'delivered', 100),
    order('D1', at(2026, 12, 2), 'delivered', 200),
    order('D2', at(2026, 12, 20), 'cancelled', 300),
  ]

  it('returns the requested number of months, newest first', () => {
    const h = buildHistory(orders, 'month', 3, new Date(2026, 11, 25))
    expect(h.map((r) => r.label)).toEqual(['December 2026', 'November 2026', 'October 2026'])
    expect(h.map((r) => r.orders)).toEqual([2, 1, 0])
    expect(h[0]).toMatchObject({ gross: 200, delivered: 200, lost: 1 })
  })

  it('returns weeks too', () => {
    const h = buildHistory(orders, 'week', 4, new Date(2026, 11, 2))
    expect(h).toHaveLength(4)
    expect(h[0].orders).toBe(1)
  })
})

describe('CSV', () => {
  it('quotes commas, quotes and newlines', () => {
    expect(csvCell('a,b')).toBe('"a,b"')
    expect(csvCell('say "hi"')).toBe('"say ""hi"""')
    expect(csvCell('line1\nline2')).toBe('"line1\nline2"')
    expect(csvCell(null)).toBe('')
    expect(csvCell(12.5)).toBe('12.5')
  })

  it('neutralises spreadsheet formulas', () => {
    expect(csvCell('=HYPERLINK("http://evil")')).toBe('"\'=HYPERLINK(""http://evil"")"')
    expect(csvCell('+92300')).toBe("'+92300")
    expect(csvCell('@SUM(A1)')).toBe("'@SUM(A1)")
    expect(csvCell(-5)).toBe('-5')
  })

  it('exports orders with a header row', () => {
    const csv = ordersToCsv([order('SL-1', at(2026, 12, 2), 'delivered', 120, { customer: { name: '=bad', city: 'Lahore', phone: '0300' } })])
    const [header, row] = csv.split('\r\n')
    expect(header.startsWith('Order,Date,Customer')).toBe(true)
    expect(row).toContain("SL-1,2026-12-02 12:00,'=bad,0300")
    expect(row).toContain('Royal Oud x1')
  })

  it('exports the history table', () => {
    const csv = historyToCsv(buildHistory([], 'month', 2, new Date(2026, 11, 2)))
    expect(csv.split('\r\n')).toHaveLength(3)
    expect(csv).toContain('December 2026,0,0,0,0,0,0,0,0')
  })
})
