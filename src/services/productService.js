// Data-access layer. Pages/components must ONLY call these functions, never import
// `data/products.js` directly. In Phase 5 swap the bodies for Supabase queries and
// nothing else in the app needs to change.
import { products, scentFamilies } from '../data/products'

const delay = (value, ms = 120) => new Promise((resolve) => setTimeout(() => resolve(value), ms))

export async function getProducts({ category, scent, query, sort } = {}) {
  let list = [...products]
  if (category && category !== 'all') list = list.filter((p) => p.category === category)
  if (scent) list = list.filter((p) => p.scent === scent)
  if (query) {
    const q = query.toLowerCase()
    list = list.filter(
      (p) => p.name.toLowerCase().includes(q) || p.notes.some((n) => n.toLowerCase().includes(q)),
    )
  }
  if (sort === 'price-asc') list.sort((a, b) => a.price - b.price)
  if (sort === 'price-desc') list.sort((a, b) => b.price - a.price)
  if (sort === 'rating') list.sort((a, b) => b.rating - a.rating)
  return delay(list)
}

export async function getProductBySlug(slug) {
  return delay(products.find((p) => p.slug === slug) ?? null)
}

export async function getFeaturedProducts(limit = 4) {
  return delay(products.filter((p) => p.badge === 'Bestseller' || p.badge === 'New').slice(0, limit))
}

export async function getScentFamilies() {
  return delay(scentFamilies)
}
