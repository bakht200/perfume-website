export const ORDER_STATUSES = [
  { id: 'pending', label: 'Pending' },
  { id: 'confirmed', label: 'Confirmed' },
  { id: 'processing', label: 'Processing' },
  { id: 'shipped', label: 'Shipped' },
  { id: 'delivered', label: 'Delivered' },
  { id: 'cancelled', label: 'Cancelled' },
]

export const REQUEST_STATUSES = [
  { id: 'received', label: 'Received' },
  { id: 'quoted', label: 'Quote sent' },
  { id: 'approved', label: 'Approved' },
  { id: 'in_production', label: 'In production' },
  { id: 'completed', label: 'Completed' },
  { id: 'declined', label: 'Declined' },
  { id: 'cancelled', label: 'Cancelled' },
]

const all = [...ORDER_STATUSES, ...REQUEST_STATUSES]
export const statusLabel = (id) => all.find((s) => s.id === id)?.label ?? id
