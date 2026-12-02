// Verifies the hosted Supabase project after running the migration + seed in the SQL Editor.
// Uses ONLY the publishable key, i.e. exactly what a website visitor can do.
// Usage: npm run db:check
import { createClient } from '@supabase/supabase-js'

const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key } = process.env
if (!url || !key) {
  console.error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY in .env')
  process.exit(1)
}

const db = createClient(url, key, { auth: { persistSession: false } })
let failed = false
const check = (ok, label, detail = '') => {
  console.log(`${ok ? '✓' : '✗'} ${label}${detail ? ` — ${detail}` : ''}`)
  if (!ok) failed = true
}

const products = await db.from('products').select('slug, price, stock, image_url')
check(!products.error && products.data.length > 0, 'visitors can read the catalogue',
  products.error?.message ?? `${products.data.length} products`)

const settings = await db.from('store_settings').select('currency, shipping_fee, free_shipping_over').single()
check(!settings.error && settings.data.currency === 'PKR', 'store settings are readable',
  settings.error?.message ?? JSON.stringify(settings.data))

const orders = await db.from('orders').select('id').limit(1)
check(Boolean(orders.error), 'visitors cannot read orders', orders.error ? orders.error.code : 'orders were readable!')

const stock = await db.from('inventory_movements').select('id').limit(1)
check(Boolean(stock.error), 'visitors cannot read the inventory log', stock.error ? stock.error.code : 'inventory was readable!')

const transition = await db.rpc('transition_order', { p_id: 'SL-0', p_to: 'confirmed' })
check(Boolean(transition.error), 'visitors cannot change order status', transition.error?.code ?? 'call succeeded!')

const tracking = await db.rpc('track_order', { p_id: 'SL-0', p_email: 'nobody@example.com' })
check(!tracking.error && tracking.data === null, 'order tracking RPC is available', tracking.error?.message ?? 'ok')

console.log(failed ? '\nSome checks failed.' : '\nSupabase is set up correctly.')
process.exit(failed ? 1 : 0)
