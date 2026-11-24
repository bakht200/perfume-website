// Orders. Phase 5: becomes `orders` + `order_items` tables in Supabase (RLS: customers read their own,
// admins read/update all). Pages call only these functions.
import { read, write, delay } from '../lib/storage'

export const ORDERS_KEY = 'shah-legacy-orders'
const load = () => read(ORDERS_KEY, [])

// Images uploaded in the admin are big data URLs — keep orders light by dropping them.
const slimItem = (i) => ({ ...i, image: i.image?.startsWith('data:') ? null : i.image })

export async function createOrder({ items, customer, payment, subtotal, shipping, total }) {
  const now = new Date().toISOString()
  const order = {
    id: `SL-${Date.now().toString().slice(-6)}`,
    status: 'pending',
    createdAt: now,
    items: items.map(slimItem),
    customer,
    payment,
    subtotal,
    shipping,
    total,
    timeline: [{ status: 'pending', at: now, note: 'Order placed' }],
  }
  write(ORDERS_KEY, [order, ...load()])
  return delay(order, 350)
}

export async function getOrders() {
  return delay([...load()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), 60)
}

export async function getOrder(id) {
  return delay(load().find((o) => o.id === id) ?? null, 60)
}

export async function updateOrderStatus(id, status, note = '') {
  const at = new Date().toISOString()
  write(ORDERS_KEY, load().map((o) => (o.id === id ? { ...o, status, timeline: [...o.timeline, { status, at, note }] } : o)))
  return delay(true, 80)
}

export async function deleteOrder(id) {
  write(ORDERS_KEY, load().filter((o) => o.id !== id))
  return delay(true, 80)
}

export const isCustomOrder = (o) => o.items.some((i) => i.tag === 'Custom blend')
