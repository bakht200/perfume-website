// Must match store_settings in supabase/seed.sql (free_shipping_over, shipping_fee).
export const FREE_SHIPPING_AT = 10000
export const SHIPPING_FEE = 250
export const shippingFor = (subtotal) => (subtotal >= FREE_SHIPPING_AT || subtotal === 0 ? 0 : SHIPPING_FEE)
export const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '')
