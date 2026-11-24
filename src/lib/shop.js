export const FREE_SHIPPING_AT = 100
export const SHIPPING_FEE = 8
export const shippingFor = (subtotal) => (subtotal >= FREE_SHIPPING_AT || subtotal === 0 ? 0 : SHIPPING_FEE)
export const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '')
