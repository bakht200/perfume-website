// Data-access layer for perfumes. Pages/components must ONLY call these functions.
// Backend mode: Supabase tables `products`, `product_images`, `scent_families` (RLS limits the public to live products).
// Demo mode (no Supabase keys): the same data kept in this browser, seeded from data/products.js.
import { products as seedProducts, scentFamilies } from '../data/products'
import { read, write, delay } from '../lib/storage'
import { db, unwrap, useBackend } from '../lib/backend'
import { fromDbProduct, fromDbScent, toDbProductFields } from '../lib/mappers'

const KEY = 'shah-legacy-products'
const PRODUCT_SELECT = '*, product_images(url, alt, sort_order, is_primary)'
const IMAGE_BUCKET = 'product-images'

export const slugify = (s) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

/* ---------- demo storage ---------- */
const load = () => {
  const stored = read(KEY, null)
  if (stored) return stored
  const seeded = seedProducts.map((p) => ({ stock: 25, isActive: true, ...p }))
  write(KEY, seeded)
  return seeded
}
const activeOnly = (list) => list.filter((p) => p.isActive !== false)

/* ---------- Storefront ---------- */
// The live catalogue is small, so backend mode fetches it once and every storefront page shares it for a minute.
// Admin changes in this tab clear it straight away; the server still checks price and stock at checkout.
const CATALOG_TTL = 60_000
let catalog = null // { at, promise }
let scents = null

function liveCatalog() {
  if (!catalog || Date.now() - catalog.at > CATALOG_TTL) {
    const promise = db().from('products').select(PRODUCT_SELECT).eq('is_active', true).is('archived_at', null).order('name')
      .then(unwrap)
      .then((rows) => rows.map(fromDbProduct))
    catalog = { at: Date.now(), promise }
    promise.catch(() => { if (catalog?.promise === promise) catalog = null })
  }
  return catalog.promise
}

export function invalidateCatalog() {
  catalog = null
}

function filterAndSort(all, { category, scent, query, sort } = {}) {
  let list = [...all]
  if (category && category !== 'all') list = list.filter((p) => p.category === category)
  if (scent) list = list.filter((p) => p.scent === scent)
  if (query?.trim()) {
    const q = query.trim().toLowerCase()
    list = list.filter((p) => p.name.toLowerCase().includes(q) || p.notes.some((n) => n.toLowerCase().includes(q)))
  }
  if (sort === 'price-asc') list.sort((a, b) => a.price - b.price)
  if (sort === 'price-desc') list.sort((a, b) => b.price - a.price)
  if (sort === 'rating') list.sort((a, b) => b.rating - a.rating)
  return list
}

export async function getProducts(options = {}) {
  if (useBackend) return filterAndSort(await liveCatalog(), options)
  return delay(filterAndSort(activeOnly(load()), options))
}

export async function getProductBySlug(slug) {
  if (useBackend) {
    const cached = (await liveCatalog()).find((p) => p.slug === slug)
    if (cached) return cached
    // Not in the live list (e.g. an admin previewing a hidden product): ask directly; RLS decides what is visible.
    const row = unwrap(await db().from('products').select(PRODUCT_SELECT).eq('slug', slug).maybeSingle())
    return row ? fromDbProduct(row) : null
  }
  return delay(activeOnly(load()).find((p) => p.slug === slug) ?? null)
}

export async function getFeaturedProducts(limit = 4) {
  const list = useBackend ? await liveCatalog() : activeOnly(load())
  const top = [...list].sort((a, b) => b.rating - a.rating).slice(0, limit)
  return useBackend ? top : delay(top)
}

export async function getNewArrivals(limit = 4) {
  if (useBackend) return [...(await liveCatalog())].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, limit)
  return delay([...activeOnly(load())].sort((a, b) => b.id - a.id).slice(0, limit))
}

export async function getScentFamilies() {
  if (useBackend) {
    scents ??= db().from('scent_families').select('*').order('sort_order').then(unwrap).then((rows) => rows.map(fromDbScent))
    scents.catch(() => { scents = null })
    return scents
  }
  return delay(scentFamilies)
}

/* ---------- Admin ---------- */
export async function adminGetProducts() {
  if (useBackend) {
    const rows = unwrap(await db().from('products').select(PRODUCT_SELECT).order('created_at', { ascending: false }))
    return rows.map(fromDbProduct)
  }
  return delay([...load()].sort((a, b) => b.id - a.id), 60)
}

export async function adminGetProduct(id) {
  if (useBackend) {
    const row = unwrap(await db().from('products').select(PRODUCT_SELECT).eq('id', id).maybeSingle())
    return row ? fromDbProduct(row) : null
  }
  return delay(load().find((p) => String(p.id) === String(id)) ?? null, 60)
}

// Stores a file in the product-images bucket and returns its public URL.
async function uploadImage(dataUrl, name) {
  const blob = await (await fetch(dataUrl)).blob()
  const path = `${slugify(name) || 'product'}-${Date.now()}.jpg`
  const { error } = await db().storage.from(IMAGE_BUCKET).upload(path, blob, { contentType: blob.type || 'image/jpeg', upsert: false })
  if (error) throw new Error(error.message)
  return db().storage.from(IMAGE_BUCKET).getPublicUrl(path).data.publicUrl
}

// Makes `url` the product's only primary image (the storage trigger keeps products.image_url in sync).
async function setPrimaryImage(productId, url, alt) {
  unwrap(await db().from('product_images').update({ is_primary: false }).eq('product_id', productId).eq('is_primary', true))
  unwrap(await db().from('product_images').insert({ product_id: productId, url, alt, is_primary: true, sort_order: 0, source: 'upload' }))
}

// Creates (no id) or updates (has id). `image` is a data URL (new upload) or an existing/pasted URL.
// `imageChanged` tells us whether the picture must be replaced.
export async function saveProduct(input) {
  invalidateCatalog()
  if (useBackend) return saveProductBackend(input)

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

async function saveProductBackend(input) {
  const fields = toDbProductFields({ ...input, slug: input.slug ? slugify(input.slug) : slugify(input.name) })
  const wantedStock = Math.max(0, Math.round(Number(input.stock) || 0))

  let id = input.id
  if (id) {
    unwrap(await db().from('products').update(fields).eq('id', id))
    const current = unwrap(await db().from('products').select('stock').eq('id', id).single())
    const delta = wantedStock - current.stock
    if (delta !== 0) unwrap(await db().rpc('adjust_stock', { p_product: id, p_delta: delta, p_note: 'Changed in admin' }))
  } else {
    // Keep slugs unique the same way the demo does: "name", "name-2", "name-3"…
    const base = fields.slug || 'perfume'
    const taken = new Set(unwrap(await db().from('products').select('slug').like('slug', `${base}%`)).map((r) => r.slug))
    let slug = base
    for (let n = 2; taken.has(slug); n += 1) slug = `${base}-${n}`
    const created = unwrap(await db().from('products').insert({ ...fields, slug }).select('id').single())
    id = created.id
    if (wantedStock > 0) unwrap(await db().rpc('adjust_stock', { p_product: id, p_delta: wantedStock, p_note: 'Opening stock' }))
  }

  if (input.imageChanged && input.image) {
    const url = input.image.startsWith('data:') ? await uploadImage(input.image, fields.name) : input.image.trim()
    await setPrimaryImage(id, url, fields.name)
  }
  return adminGetProduct(id)
}

// "Delete" archives the product: it disappears from the store but orders keep their history.
export async function deleteProduct(id) {
  invalidateCatalog()
  if (useBackend) {
    unwrap(await db().from('products').update({ is_active: false, archived_at: new Date().toISOString() }).eq('id', id))
    return true
  }
  write(KEY, load().filter((p) => String(p.id) !== String(id)))
  return delay(true, 80)
}

export async function patchProduct(id, patch) {
  invalidateCatalog()
  if (useBackend) {
    const row = {}
    if ('isActive' in patch) row.is_active = Boolean(patch.isActive)
    unwrap(await db().from('products').update(row).eq('id', id))
    return true
  }
  write(KEY, load().map((p) => (String(p.id) === String(id) ? { ...p, ...patch } : p)))
  return delay(true, 60)
}

export const PRODUCT_KEY = KEY
