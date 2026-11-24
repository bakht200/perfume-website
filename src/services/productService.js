// Data-access layer. Pages/components must ONLY call these functions.
// Today products live in localStorage (seeded from data/products.js) so the admin panel
// can add/edit/delete them. Phase 4/5: swap the bodies for Supabase queries.
import { products as seedProducts, scentFamilies } from '../data/products'
import { read, write, delay } from '../lib/storage'

const KEY = 'shah-legacy-products'

const load = () => {
  const stored = read(KEY, null)
  if (stored) return stored
  const seeded = seedProducts.map((p) => ({ stock: 25, isActive: true, ...p }))
  write(KEY, seeded)
  return seeded
}
const activeOnly = (list) => list.filter((p) => p.isActive !== false)

export const slugify = (s) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

/* ---------- Storefront ---------- */
export async function getProducts({ category, scent, query, sort } = {}) {
  let list = activeOnly(load())
  if (category && category !== 'all') list = list.filter((p) => p.category === category)
  if (scent) list = list.filter((p) => p.scent === scent)
  if (query) {
    const q = query.toLowerCase()
    list = list.filter((p) => p.name.toLowerCase().includes(q) || p.notes.some((n) => n.toLowerCase().includes(q)))
  }
  if (sort === 'price-asc') list.sort((a, b) => a.price - b.price)
  if (sort === 'price-desc') list.sort((a, b) => b.price - a.price)
  if (sort === 'rating') list.sort((a, b) => b.rating - a.rating)
  return delay(list)
}

export async function getProductBySlug(slug) {
  return delay(activeOnly(load()).find((p) => p.slug === slug) ?? null)
}

export async function getFeaturedProducts(limit = 4) {
  return delay([...activeOnly(load())].sort((a, b) => b.rating - a.rating).slice(0, limit))
}

export async function getNewArrivals(limit = 4) {
  return delay([...activeOnly(load())].sort((a, b) => b.id - a.id).slice(0, limit))
}

export async function getScentFamilies() {
  return delay(scentFamilies)
}

/* ---------- Admin ---------- */
export async function adminGetProducts() {
  return delay([...load()].sort((a, b) => b.id - a.id), 60)
}

export async function adminGetProduct(id) {
  return delay(load().find((p) => String(p.id) === String(id)) ?? null, 60)
}

// Creates (no id) or updates (has id). Returns the saved product.
export async function saveProduct(input) {
  const list = load()
  const name = input.name.trim()
  let slug = slugify(input.slug || name)
  const clash = (s) => list.some((p) => p.slug === s && String(p.id) !== String(input.id))
  if (clash(slug)) {
    let n = 2
    while (clash(`${slug}-${n}`)) n += 1
    slug = `${slug}-${n}`
  }
  const product = {
    rating: 4.5,
    badge: null,
    ...input,
    name,
    slug,
    price: Number(input.price) || 0,
    stock: Math.max(0, Number(input.stock) || 0),
    notes: (input.notes ?? []).map((n) => n.trim()).filter(Boolean),
  }
  let next
  if (input.id) {
    next = list.map((p) => (String(p.id) === String(input.id) ? { ...p, ...product } : p))
  } else {
    product.id = Date.now()
    next = [product, ...list]
  }
  write(KEY, next)
  return delay(product, 150)
}

export async function deleteProduct(id) {
  write(KEY, load().filter((p) => String(p.id) !== String(id)))
  return delay(true, 80)
}

export async function patchProduct(id, patch) {
  write(KEY, load().map((p) => (String(p.id) === String(id) ? { ...p, ...patch } : p)))
  return delay(true, 60)
}

export const PRODUCT_KEY = KEY
