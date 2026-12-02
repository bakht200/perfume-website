import Icon from './Icon'

export default function Stars({ value, size = 13, showValue = false }) {
  return (
    <span className="stars" role="img" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={`stars__star ${value >= n - 0.25 ? 'is-on' : ''}`}>
          <Icon name="star" size={size} filled strokeWidth={0} />
        </span>
      ))}
      {showValue && <span className="stars__value">{value}</span>}
    </span>
  )
}
