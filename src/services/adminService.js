// Admin dashboard stats, admin counts, and the demo-only admin session.
// Backend mode: admin sign-in is Supabase Auth (see authService.adminSignIn); the role is checked in the database.
import { read, write, remove, delay } from '../lib/storage'
import { db, dbError, useBackend } from '../lib/backend'
import { ORDERS_KEY, getOrders } from './orderService'
import { PRODUCT_KEY, adminGetProducts } from './productService'
import { REQUESTS_KEY_NAME } from './customService'

const SESSION_KEY = 'shah-legacy-admin'

// Demo sign-in exists for development and automated tests only. `import.meta.env.DEV` is replaced at
// build time, so a production build contains neither the demo password nor a way to use it.
export const demoAdminAllowed = import.meta.env.DEV && !useBackend
export const DEMO_ADMIN = import.meta.env.DEV ? { email: 'admin@shahlegacy.com', password: 'admin123' } : null

export const getAdminSession = () => read(SESSION_KEY, null)

export async function adminLogin(email, password) {
  await delay(null, 400)
  if (!demoAdminAllowed) throw new Error('Admin sign-in is not connected yet.')
  if (email.trim().toLowerCase() === DEMO_ADMIN.email && password === DEMO_ADMIN.password) {
    const session = { email: DEMO_ADMIN.email, name: 'Store Admin', at: new Date().toISOString() }
    write(SESSION_KEY, session)
    return session
  }
  throw new Error('Incorrect email or password.')
}

export const adminLogout = () => remove(SESSION_KEY)

const demoOrders = () => read(ORDERS_KEY, [])
const requests = () => read(REQUESTS_KEY_NAME, [])
const demoProducts = () => read(PRODUCT_KEY, [])

export async function getAdminCounts() {
  if (useBackend) {
    // Count only: no order data is downloaded for the menu badge.
    const { count, error } = await db().from('orders').select('id', { count: 'exact', head: true }).eq('status', 'pending')
    if (error) throw dbError(error)
    return { orders: count ?? 0, requests: 0 }
  }
  return delay({
    orders: demoOrders().filter((o) => o.status === 'pending').length,
    requests: requests().filter((r) => r.status === 'received').length,
  }, 30)
}

const dayKey = (d) => new Date(d).toISOString().slice(0, 10)

// Pure: builds the dashboard numbers from orders, products and requests.
export function buildDashboard(os, ps, rs) {
  const live = os.filter((o) => o.status !== 'cancelled')

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date()
    d.setDate(d.getDate() - (6 - i))
    return { key: dayKey(d), label: d.toLocaleDateString(undefined, { weekday: 'short' }), total: 0, count: 0 }
  })
  live.forEach((o) => {
    const day = days.find((d) => d.key === dayKey(o.createdAt))
    if (day) { day.total += o.total; day.count += 1 }
  })

  const byStatus = {}
  os.forEach((o) => { byStatus[o.status] = (byStatus[o.status] ?? 0) + 1 })

  const sold = {}
  live.forEach((o) => o.items.forEach((i) => {
    sold[i.name] = sold[i.name] ?? { name: i.name, qty: 0, revenue: 0 }
    sold[i.name].qty += i.qty
    sold[i.name].revenue += i.qty * i.price
  }))

  return {
    revenue: live.reduce((n, o) => n + o.total, 0),
    orderCount: os.length,
    pendingOrders: os.filter((o) => o.status === 'pending').length,
    customOrders: os.filter((o) => o.items.some((i) => i.tag === 'Custom blend')).length,
    newRequests: rs.filter((r) => r.status === 'received').length,
    requestCount: rs.length,
    productCount: ps.length,
    activeProducts: ps.filter((p) => p.isActive !== false).length,
    lowStock: ps.filter((p) => p.isActive !== false && p.stock <= 5).sort((a, b) => a.stock - b.stock),
    days,
    byStatus,
    topProducts: Object.values(sold).sort((a, b) => b.qty - a.qty).slice(0, 5),
    recentOrders: [...os].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6),
    recentRequests: [...rs].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 4),
    empty: os.length === 0 && rs.length === 0,
  }
}

export async function getDashboardStats() {
  if (useBackend) {
    const [os, ps] = await Promise.all([getOrders(), adminGetProducts()])
    return buildDashboard(os, ps, [])
  }
  return delay(buildDashboard(demoOrders(), demoProducts(), requests()), 80)
}

/* ---------- Demo data (development only) ---------- */
const people = [
  ['Ayesha Khan', 'ayesha@example.com', 'Lahore'], ['Omar Farooq', 'omar@example.com', 'Karachi'], ['Sara Ahmed', 'sara@example.com', 'Islamabad'],
  ['Hassan Ali', 'hassan@example.com', 'Dubai'], ['Maryam Noor', 'maryam@example.com', 'Doha'], ['Bilal Rashid', 'bilal@example.com', 'Riyadh'],
]
const statuses = ['delivered', 'delivered', 'dispatched', 'packed', 'confirmed', 'pending', 'pending', 'delivered', 'cancelled', 'pending']

export async function seedDemoData() {
  if (useBackend) throw new Error('Demo data is only available in demo mode.')
  const ps = demoProducts().filter((p) => p.isActive !== false)
  const day = 86400000
  const fresh = statuses.map((status, i) => {
    const at = new Date(Date.now() - (i * 0.8 + Math.random() * 0.5) * day).toISOString()
    const [name, email, city] = people[i % people.length]
    const pick = [ps[i % ps.length], ps[(i + 3) % ps.length]].slice(0, 1 + (i % 2))
    const items = pick.map((p) => ({ id: p.id, slug: p.slug, name: p.name, price: p.price, size: p.size, image: p.image?.startsWith('data:') ? null : p.image, qty: 1 + (i % 3 === 0 ? 1 : 0) }))
    if (i === 3 || i === 6) items.push({ id: `custom-demo-${i}`, slug: 'custom', name: i === 3 ? 'Layla Noir' : 'Golden Hour', price: 168, size: '100 ml Extrait de Parfum', image: '/images/products/midnight-jasmine.jpg', href: '/custom?mode=blend', tag: 'Custom blend', details: 'Oriental · Saffron, Jasmine, Vanilla, Oud · Gift wrapped', qty: 1 })
    const subtotal = items.reduce((n, it) => n + it.price * it.qty, 0)
    const shipping = subtotal >= 10000 ? 0 : 250
    const timeline = [{ status: 'pending', at, note: 'Order placed' }]
    const flow = ['confirmed', 'packed', 'dispatched', 'delivered']
    if (status === 'cancelled') timeline.push({ status: 'cancelled', at, note: 'Cancelled at customer request' })
    else flow.slice(0, flow.indexOf(status) + 1).forEach((s) => timeline.push({ status: s, at, note: '' }))
    return { id: `SL-${String(480100 + i * 37)}`, status, createdAt: at, items, customer: { name, email, phone: '+00 000 000000', address: '12 Rose Garden Road', city, payment: i % 2 ? 'cod' : 'card' }, payment: i % 2 ? 'cod' : 'card', subtotal, shipping, total: subtotal + shipping, timeline }
  })
  write(ORDERS_KEY, [...fresh, ...demoOrders()])

  const mkReq = (n, status, name, perfume, brand, extra = {}) => {
    const at = new Date(Date.now() - n * day).toISOString()
    return { id: `REQ-${480900 + Math.round(n * 10)}`, status, createdAt: at, perfumeName: perfume, brand, website: `https://example.com/${perfume.toLowerCase().replace(/ /g, '-')}`, size: '50 ml', quantity: 1, budget: 'Give me your best price', name, email: `${name.split(' ')[0].toLowerCase()}@example.com`, phone: '+00 000 000000', notes: '', quotePrice: null, timeline: [{ status: 'received', at, note: 'Request submitted' }], ...extra }
  }
  write(REQUESTS_KEY_NAME, [
    mkReq(0.3, 'received', 'Zainab Malik', 'Baccarat Rouge 540', 'Maison Francis Kurkdjian'),
    mkReq(1.4, 'quoted', 'Imran Shah', 'Oud Wood', 'Tom Ford', { quotePrice: 98 }),
    mkReq(3, 'in_production', 'Nadia Hussain', 'Santal 33', 'Le Labo', { quotePrice: 85 }),
    ...requests(),
  ])
  return delay(true, 300)
}

export async function resetAllData() {
  if (useBackend) throw new Error('Reset is only available in demo mode.')
  ;[ORDERS_KEY, REQUESTS_KEY_NAME, PRODUCT_KEY].forEach(remove)
  return delay(true, 200)
}
