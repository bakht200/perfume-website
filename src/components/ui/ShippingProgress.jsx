import { FREE_SHIPPING_AT } from '../../lib/shop'
import { formatPrice } from '../../lib/useAsync'
import Icon from './Icon'

export default function ShippingProgress({ subtotal }) {
  const left = Math.max(0, FREE_SHIPPING_AT - subtotal)
  const pct = Math.min(100, (subtotal / FREE_SHIPPING_AT) * 100)
  return (
    <div className="ship-progress">
      <p>
        <Icon name="truck" size={16} />
        {left > 0 ? <span>You&apos;re <strong>{formatPrice(left)}</strong> away from free shipping</span> : <span>You&apos;ve unlocked <strong>free shipping</strong></span>}
      </p>
      <div className="ship-progress__bar"><span style={{ width: `${pct}%` }} /></div>
    </div>
  )
}
