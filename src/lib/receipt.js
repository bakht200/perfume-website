// What the courier collects at the door (0 when the order is already paid).
export function amountDue(order) {
  const method = order.payment ?? order.payment_method ?? order.customer?.payment
  if (method !== 'cod') return 0
  if (order.status === 'delivered' || order.status === 'refunded') return 0
  return order.total
}

export const paymentLabel = (order) => ((order.payment ?? order.payment_method ?? order.customer?.payment) === 'card' ? 'Card' : 'Cash on delivery')
