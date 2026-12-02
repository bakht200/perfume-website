// Order lifecycle for the UI. The database enforces the same rules in
// public.order_next_statuses() / transition_order() — keep the two in sync (both are tested).

export const ORDER_FLOW = {
  pending:            { label: 'Pending',            customer: 'Order placed',            next: ['confirmed', 'cancelled'] },
  confirmed:          { label: 'Confirmed',          customer: 'Confirmed',               next: ['packed', 'cancelled'] },
  packed:             { label: 'Packed',             customer: 'Being prepared',          next: ['dispatched', 'cancelled'] },
  dispatched:         { label: 'Dispatched',         customer: 'On the way',              next: ['out_for_delivery', 'delivered', 'delivery_failed'] },
  out_for_delivery:   { label: 'Out for delivery',   customer: 'Out for delivery',        next: ['delivered', 'delivery_failed'] },
  delivered:          { label: 'Delivered',          customer: 'Delivered',               next: ['return_requested'] },
  delivery_failed:    { label: 'Delivery failed',    customer: 'Delivery attempt failed', next: ['out_for_delivery', 'returned_to_seller'] },
  returned_to_seller: { label: 'Returned to seller', customer: 'Returned',                next: [] },
  cancelled:          { label: 'Cancelled',          customer: 'Cancelled',               next: [] },
  return_requested:   { label: 'Return requested',   customer: 'Return requested',        next: ['return_approved', 'delivered'] },
  return_approved:    { label: 'Return approved',    customer: 'Return approved',         next: ['returned'] },
  returned:           { label: 'Returned',           customer: 'Returned',                next: ['refunded'] },
  refunded:           { label: 'Refunded',           customer: 'Refunded',                next: [] },
}

export const ORDER_STATUS_IDS = Object.keys(ORDER_FLOW)

export const PAYMENT_STATUSES = {
  unpaid: 'Unpaid',
  paid: 'Paid',
  refund_pending: 'Refund pending',
  refunded: 'Refunded',
  failed: 'Failed',
}

export const CANCEL_REASONS = ['Ordered by mistake', 'Found a better price', 'Delivery takes too long', 'Changed my mind', 'Other']
export const DELIVERY_FAILED_REASONS = ['Customer unreachable', 'Wrong or incomplete address', 'Customer refused parcel', 'Customer not home', 'Other']

export const isFinal = (status) => ORDER_FLOW[status]?.next.length === 0
export const canTransition = (from, to) => Boolean(ORDER_FLOW[from]?.next.includes(to))

// Buyer stepper: Placed → Confirmed → Being prepared → On the way → Delivered.
export const CUSTOMER_STEPS = ['Order placed', 'Confirmed', 'Being prepared', 'On the way', 'Delivered']
const STEP_INDEX = { pending: 0, confirmed: 1, packed: 2, dispatched: 3, out_for_delivery: 3, delivery_failed: 3, delivered: 4 }

// Returns { step, exception } — step is the index of the last reached step (or -1),
// exception is a buyer-facing message for states off the happy path.
export function customerProgress(status) {
  if (status in STEP_INDEX) {
    return { step: STEP_INDEX[status], exception: status === 'delivery_failed' ? 'Delivery attempt failed — we will contact you to arrange another try.' : null }
  }
  const messages = {
    cancelled: 'This order was cancelled.',
    returned_to_seller: 'This parcel was returned to us after delivery attempts failed.',
    return_requested: 'Your return request is being reviewed.',
    return_approved: 'Your return is approved — please send the item back.',
    returned: 'We have received your return.',
    refunded: 'Your refund has been sent.',
  }
  return { step: ['return_requested', 'return_approved', 'returned', 'refunded'].includes(status) ? 4 : -1, exception: messages[status] ?? null }
}

export const canBuyerCancel = (status) => status === 'pending' || status === 'confirmed'

export function canBuyerReturn(order, returnWindowDays, now = new Date()) {
  const delivered = order.deliveredAt ?? order.delivered_at
  if (order.status !== 'delivered' || !delivered) return false
  const deadline = new Date(delivered).getTime() + returnWindowDays * 86400000
  return now.getTime() <= deadline
}

// Admin action buttons: label + which inputs the dialog must collect for transition_order().
const ACTIONS = {
  confirmed:          { label: 'Confirm order' },
  packed:             { label: 'Mark as packed' },
  dispatched:         { label: 'Dispatch', fields: ['courier', 'tracking_number', 'tracking_url'], required: ['courier', 'tracking_number'] },
  out_for_delivery:   { label: 'Out for delivery' },
  delivered:          { label: 'Mark delivered' },
  delivery_failed:    { label: 'Delivery failed', tone: 'danger', fields: ['note'], required: ['note'] },
  returned_to_seller: { label: 'Returned to seller', tone: 'danger', fields: ['restock', 'note'], required: ['restock'] },
  cancelled:          { label: 'Cancel order', tone: 'danger', fields: ['note'], required: ['note'] },
  return_requested:   { label: 'Log return request', fields: ['note'], required: ['note'] },
  return_approved:    { label: 'Approve return' },
  returned:           { label: 'Return received', fields: ['restock', 'note'], required: ['restock'] },
  refunded:           { label: 'Record refund', fields: ['amount', 'method', 'reference', 'note'], required: ['amount', 'method', 'reference'] },
}

export function adminActions(order, { maxDeliveryAttempts = 3 } = {}) {
  const from = order.status
  return (ORDER_FLOW[from]?.next ?? [])
    .filter((to) => !(from === 'delivery_failed' && to === 'out_for_delivery' && (order.deliveryAttempts ?? order.delivery_attempts ?? 0) >= maxDeliveryAttempts))
    .map((to) => {
      if (from === 'return_requested' && to === 'delivered') {
        return { to, label: 'Reject return', tone: 'danger', fields: ['note'], required: ['note'] }
      }
      if (from === 'delivery_failed' && to === 'out_for_delivery') {
        return { to, label: 'Retry delivery', fields: ['note'], required: [] }
      }
      return { to, fields: [], required: [], tone: 'default', ...ACTIONS[to] }
    })
}
