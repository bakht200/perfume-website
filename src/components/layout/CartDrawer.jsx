import { useEffect, useRef } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useCart } from '../../context/CartContext'
import { useLockScroll } from '../../lib/useLockScroll'
import { useEscape } from '../../lib/useEscape'
import { formatPrice } from '../../lib/useAsync'
import { shippingFor } from '../../lib/shop'
import Icon from '../ui/Icon'
import Qty from '../ui/Qty'
import SmartImage from '../ui/SmartImage'
import ShippingProgress from '../ui/ShippingProgress'

export default function CartDrawer() {
  const { items, drawerOpen, closeDrawer, updateQty, removeItem, subtotal, count } = useCart()
  const { pathname } = useLocation()
  const closeRef = useRef(null)

  useLockScroll(drawerOpen)
  useEscape(drawerOpen, closeDrawer)
  useEffect(() => { closeDrawer() }, [pathname]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (drawerOpen) closeRef.current?.focus() }, [drawerOpen])

  return (
    <div className={`drawer-root ${drawerOpen ? 'is-open' : ''}`} aria-hidden={!drawerOpen}>
      <div className="drawer-overlay" onClick={closeDrawer} />
      <aside className="drawer drawer--right" role="dialog" aria-modal="true" aria-label="Shopping bag" inert={!drawerOpen}>
        <header className="drawer__head">
          <h2>Your bag <span>({count})</span></h2>
          <button ref={closeRef} type="button" className="icon-btn" onClick={closeDrawer} aria-label="Close bag"><Icon name="close" size={22} /></button>
        </header>

        {items.length === 0 ? (
          <div className="drawer__empty">
            <Icon name="bag" size={44} strokeWidth={1} />
            <p>Your bag is empty</p>
            <Link to="/shop" className="btn" onClick={closeDrawer}>Start shopping</Link>
          </div>
        ) : (
          <>
            <div className="drawer__body">
              <ShippingProgress subtotal={subtotal} />
              <ul className="mini-lines">
                {items.map((i) => (
                  <li key={i.id} className="mini-line">
                    <Link to={i.href ?? `/product/${i.slug}`} className="mini-line__img"><SmartImage src={i.image} alt={i.name} ratio="3 / 4" /></Link>
                    <div className="mini-line__info">
                      {i.tag && <span className="item-tag">{i.tag}</span>}
                      <Link to={i.href ?? `/product/${i.slug}`} className="mini-line__name">{i.name}</Link>
                      <p className="small muted">{i.size}</p>
                      {i.details && <p className="small muted item-details">{i.details}</p>}
                      <div className="mini-line__row">
                        <Qty value={i.qty} min={0} onChange={(q) => updateQty(i.id, q)} label={`${i.name} quantity`} />
                        <span className="price">{formatPrice(i.price * i.qty)}</span>
                      </div>
                      <button type="button" className="link-btn small" onClick={() => removeItem(i.id)}>Remove</button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
            <footer className="drawer__foot">
              <p className="summary__row"><span>Subtotal</span><strong>{formatPrice(subtotal)}</strong></p>
              <p className="small muted">Shipping: {shippingFor(subtotal) ? formatPrice(shippingFor(subtotal)) : 'Free'} · Taxes calculated at checkout</p>
              <Link to="/checkout" className="btn btn--block" onClick={closeDrawer}>Checkout</Link>
              <Link to="/bag" className="btn btn--outline btn--block" onClick={closeDrawer}>View bag</Link>
            </footer>
          </>
        )}
      </aside>
    </div>
  )
}
