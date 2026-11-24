// Thin wrapper over localStorage. Services use this today; in Phase 4/5 the services
// switch to Supabase and this file is only used for cart/wishlist/session caching.
export function read(key, fallback = null) {
  try {
    const raw = localStorage.getItem(key)
    return raw == null ? fallback : JSON.parse(raw)
  } catch {
    return fallback
  }
}

export function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    throw new Error('Browser storage is full. Remove some items or use a smaller image.')
  }
}

export const remove = (key) => localStorage.removeItem(key)
export const delay = (value, ms = 120) => new Promise((resolve) => setTimeout(() => resolve(value), ms))
export const uid = (prefix) => `${prefix}-${Date.now().toString().slice(-6)}${Math.floor(Math.random() * 90 + 10)}`
