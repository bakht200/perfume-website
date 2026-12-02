// Orders. Backend mode goes through the database functions (place_order, my_orders, admin_list_orders,
// transition_order, add_order_note, mark_receipts_printed) so every business rule lives in one place.
// Demo mode keeps orders in this browser. Pages call only these functions.
import { read, write, delay } from '../lib/storage'
import { db, unwrap, useBackend } from '../lib/backend'
import { fromDbOrder } from '../lib/mappers'

export const ORDERS_KEY = 'shah-legacy-orders'
const load = () => read(ORDERS_KEY, [])

// Images uploaded in the admin are big data URLs — keep orders light by dropping them.
const slimItem = (i) => ({ ...i, image: i.image?.startsWith('data:') ? null : i.image })

/* ---------- Customer ---------- */

// items: cart lines [{ id: productId, qty }]. `idempotencyKey` makes a retried submit return the same order.
export async function createOrder({ items, customer, payment, subtotal, shipping, total, idempotencyKey }) {
  invalidateOrders()
  if (useBackend) {
    const data = unwrap(await db().rpc('place_order', {
      p_items: items.map((i) => ({ product_id: i.id, qty: i.qty })),
      p_customer: {
        name: customer.name,
        email: customer.email,
        phone: customer.phone,
        address: customer.address,
        city: customer.city,
        postal_code: customer.postalCode ?? '',
        notes: customer.notes ?? '',
      },
      p_payment: payment,
      p_idempotency_key: idempotencyKey ?? null,
    }))
    return fromDbOrder(data)
  }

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

// Signed-in customer's own orders (RLS-safe: the function only returns the caller's orders).
export async function getMyOrders() {
  if (useBackend) return unwrap(await db().rpc('my_orders')).map(fromDbOrder)
  return getOrders()
}

// Order tracking for guests and customers: order number + the email used at checkout (the database checks both).
export async function trackOrder(orderId, email) {
  const id = orderId.trim().toUpperCase()
  if (useBackend) {
    const data = unwrap(await db().rpc('track_order', { p_id: id, p_email: email.trim() }))
    return data ? fromDbOrder(data) : null
  }
  const found = load().find((o) => o.id === id && o.customer.email.toLowerCase() === email.trim().toLowerCase())
  return delay(found ?? null, 80)
}

// Signed-in customer cancels an order that has not been dispatched. Stock is put back by the database.
export async function cancelMyOrder(id, reason) {
  invalidateOrders()
  if (useBackend) return fromDbOrder(unwrap(await db().rpc('cancel_my_order', { p_id: id, p_reason: reason, p_email: null, p_phone: null })))
  return updateOrderStatus(id, 'cancelled', `Cancelled by customer: ${reason}`)
}

// Customer asks to return a delivered order within the return window.
export async function requestReturn(id, reason) {
  invalidateOrders()
  if (useBackend) return fromDbOrder(unwrap(await db().rpc('request_return', { p_id: id, p_reason: reason, p_email: null, p_phone: null })))
  return updateOrderStatus(id, 'return_requested', reason)
}

/* ---------- Admin ---------- */

// Admin pages (orders, dashboard, receipts, reports) share one recent copy of the order list so moving between
// them is instant. Any change made here clears it; new customer orders show up within LIST_TTL.
const LIST_TTL = 15_000
let orderList = null // { at, promise }
export function invalidateOrders() {
  orderList = null
}

export async function getOrders({ fresh = false } = {}) {
  if (useBackend) {
    if (fresh || !orderList || Date.now() - orderList.at > LIST_TTL) {
      const promise = db().rpc('admin_list_orders', { p_limit: 500 }).then(unwrap).then((rows) => rows.map(fromDbOrder))
      orderList = { at: Date.now(), promise }
      promise.catch(() => { if (orderList?.promise === promise) orderList = null })
    }
    return orderList.promise
  }
  return delay([...load()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), 60)
}

export async function getOrder(id) {
  if (useBackend) {
    const data = unwrap(await db().rpc('admin_get_order', { p_id: id }))
    return data ? fromDbOrder(data) : null
  }
  return delay(load().find((o) => o.id === id) ?? null, 60)
}

// Moves an order along the lifecycle. `meta` carries the extra facts a step needs
// (courier + tracking, restock choice, refund details). The database enforces the rules.
export async function transitionOrder(id, to, { note = '', meta = {}, expectedFrom } = {}) {
  invalidateOrders()
  if (useBackend) {
    const data = unwrap(await db().rpc('transition_order', {
      p_id: id,
      p_to: to,
      p_note: note || null,
      p_meta: meta,
      p_expected_from: expectedFrom ?? null,
    }))
    return fromDbOrder(data)
  }
  return updateOrderStatus(id, to, note)
}

export async function addOrderNote(id, note, visibleToCustomer = false) {
  invalidateOrders()
  if (useBackend) {
    unwrap(await db().rpc('add_order_note', { p_id: id, p_note: note, p_visible_to_customer: visibleToCustomer }))
    return true
  }
  const at = new Date().toISOString()
  write(ORDERS_KEY, load().map((o) => (o.id === id ? { ...o, notes: [...(o.notes ?? []), { at, note, visibleToCustomer }] } : o)))
  return delay(true, 40)
}

// Remembers which orders have a printed receipt, so the admin can see what still needs one.
export async function markReceiptsPrinted(ids) {
  invalidateOrders()
  if (useBackend) {
    unwrap(await db().rpc('mark_receipts_printed', { p_ids: ids }))
    return true
  }
  const at = new Date().toISOString()
  const wanted = new Set(ids)
  write(ORDERS_KEY, load().map((o) => (wanted.has(o.id) ? { ...o, receiptPrintedAt: at } : o)))
  return delay(true, 60)
}

// Orders that are being prepared for dispatch and have no printed receipt yet.
export const needsReceipt = (o) => ['confirmed', 'packed'].includes(o.status) && !o.receiptPrintedAt

// Demo only: records a status change without the lifecycle rules (the database enforces them in backend mode).
export async function updateOrderStatus(id, status, note = '') {
  invalidateOrders()
  const at = new Date().toISOString()
  write(ORDERS_KEY, load().map((o) => (o.id === id ? { ...o, status, timeline: [...o.timeline, { status, at, note }] } : o)))
  return delay(true, 80)
}

export async function deleteOrder(id) {
  invalidateOrders()
  if (useBackend) throw new Error('Orders are kept for records. Cancel the order instead.')
  write(ORDERS_KEY, load().filter((o) => o.id !== id))
  return delay(true, 80)
}

export const isCustomOrder = (o) => o.items.some((i) => i.tag === 'Custom blend')
