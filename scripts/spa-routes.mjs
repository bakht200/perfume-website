// GitHub Pages has no SPA fallback: unknown paths get 404.html with a 404 status (bad for link previews and search).
// Give every fixed page address its own copy of index.html so it returns 200. Dynamic pages (/product/…) still use 404.html.
import { copyFileSync, mkdirSync } from 'node:fs'
import path from 'node:path'

const DIST = path.resolve('dist')
const ROUTES = [
  'shop', 'scents', 'bag', 'checkout', 'order-confirmation', 'wishlist', 'search', 'sign-in', 'account', 'track-order', 'about', 'contact',
  'admin', 'admin/login', 'admin/orders', 'admin/products', 'admin/products/new', 'admin/receipts', 'admin/reports', 'admin/settings',
]
const index = path.join(DIST, 'index.html')
copyFileSync(index, path.join(DIST, '404.html'))
for (const route of ROUTES) {
  // "shop.html" answers /shop directly; "shop/index.html" answers /shop/ (and parents of nested routes).
  mkdirSync(path.join(DIST, path.dirname(route)), { recursive: true })
  copyFileSync(index, path.join(DIST, `${route}.html`))
  mkdirSync(path.join(DIST, route), { recursive: true })
  copyFileSync(index, path.join(DIST, route, 'index.html'))
}
console.log(`SPA routes: ${ROUTES.length} page addresses + 404.html`)
