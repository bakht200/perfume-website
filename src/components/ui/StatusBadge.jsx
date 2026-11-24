import { statusLabel } from '../../lib/statuses'

export default function StatusBadge({ status }) {
  return <span className={`status status--${status}`}>{statusLabel(status)}</span>
}
