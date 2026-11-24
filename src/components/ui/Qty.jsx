import Icon from './Icon'

export default function Qty({ value, onChange, min = 1, label = 'Quantity' }) {
  return (
    <div className="qty" role="group" aria-label={label}>
      <button type="button" onClick={() => onChange(value - 1)} aria-label="Decrease quantity" disabled={value <= min && min > 0}>
        <Icon name="minus" size={14} />
      </button>
      <span aria-live="polite">{value}</span>
      <button type="button" onClick={() => onChange(value + 1)} aria-label="Increase quantity">
        <Icon name="plus" size={14} />
      </button>
    </div>
  )
}
