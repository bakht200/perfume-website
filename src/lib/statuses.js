import { ORDER_FLOW, ORDER_STATUS_IDS } from './orderFlow'

// Every order status, in lifecycle order (labels come from orderFlow.js, the single source of the rules).
export const ORDER_STATUSES = ORDER_STATUS_IDS.map((id) => ({ id, label: ORDER_FLOW[id].label }))

export const REQUEST_STATUSES = [
  { id: 'received', label: 'Received' },
  { id: 'quoted', label: 'Quote sent' },
  { id: 'approved', label: 'Approved' },
  { id: 'in_production', label: 'In production' },
  { id: 'completed', label: 'Completed' },
  { id: 'declined', label: 'Declined' },
  { id: 'cancelled', label: 'Cancelled' },
]

const lifecycle = Object.entries(ORDER_FLOW).map(([id, v]) => ({ id, label: v.label }))
const all = [...ORDER_STATUSES, ...REQUEST_STATUSES, ...lifecycle]
export const statusLabel = (id) => all.find((s) => s.id === id)?.label ?? id
