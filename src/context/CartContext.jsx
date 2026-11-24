import { createContext, useContext, useEffect, useMemo, useState } from 'react'

const CartContext = createContext(null)
const STORAGE_KEY = 'shah-legacy-cart'

export function CartProvider({ children }) {
  const [items, setItems] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? []
    } catch {
      return []
    }
  })
  const [drawerOpen, setDrawerOpen] = useState(false)

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  }, [items])

  const value = useMemo(() => {
    const addItem = (product, qty = 1, { openDrawer = true } = {}) => {
      setItems((prev) => {
        const existing = prev.find((i) => i.id === product.id)
        if (existing) return prev.map((i) => (i.id === product.id ? { ...i, qty: i.qty + qty } : i))
        return [...prev, { id: product.id, slug: product.slug, name: product.name, price: product.price, size: product.size, image: product.image, href: product.href, details: product.details, tag: product.tag, qty }]
      })
      if (openDrawer) setDrawerOpen(true)
    }
    const updateQty = (id, qty) =>
      setItems((prev) => (qty <= 0 ? prev.filter((i) => i.id !== id) : prev.map((i) => (i.id === id ? { ...i, qty } : i))))
    const removeItem = (id) => setItems((prev) => prev.filter((i) => i.id !== id))
    const clear = () => setItems([])
    const count = items.reduce((n, i) => n + i.qty, 0)
    const subtotal = items.reduce((n, i) => n + i.qty * i.price, 0)
    return {
      items, addItem, updateQty, removeItem, clear, count, subtotal,
      drawerOpen, openDrawer: () => setDrawerOpen(true), closeDrawer: () => setDrawerOpen(false),
    }
  }, [items, drawerOpen])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used inside <CartProvider>')
  return ctx
}
