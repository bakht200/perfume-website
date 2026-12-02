import { describe, expect, it } from 'vitest'
import { fromDbOrder, fromDbProduct, toDbProductFields } from './mappers'
import { adminActions, canBuyerReturn } from './orderFlow'
import { formatPrice } from './useAsync'

describe('fromDbProduct', () => {
  const row = {
    id: '7', slug: 'rose-reverie', name: 'Rose Reverie', description: null, category: 'women', scent: 'floral',
    price: '8900.00', size: '50ml', rating: '4.7', badge: null, image_url: '/a.jpg', notes: ['Rose'],
    stock: 12, is_active: true, archived_at: null, created_at: '2026-01-01T00:00:00Z',
    product_images: [
      { url: '/b.jpg', alt: 'b', sort_order: 1, is_primary: false },
      { url: '/a.jpg', alt: 'a', sort_order: 0, is_primary: true },
    ],
  }

  it('turns numeric strings into numbers and the primary image first', () => {
    const p = fromDbProduct(row)
    expect(p.id).toBe(7)
    expect(p.price).toBe(8900)
    expect(p.rating).toBe(4.7)
    expect(p.image).toBe('/a.jpg')
    expect(p.images[0].url).toBe('/a.jpg')
  })

  it('treats archived products as not live', () => {
    expect(fromDbProduct({ ...row, archived_at: '2026-02-01T00:00:00Z' }).isActive).toBe(false)
  })
})

describe('toDbProductFields', () => {
  it('trims text, drops empty notes and never writes stock', () => {
    const fields = toDbProductFields({ name: '  Oud  ', slug: 'oud', price: '120', size: '', badge: '', notes: ['Oud', ' ', 'Amber'], stock: 9 })
    expect(fields.name).toBe('Oud')
    expect(fields.notes).toEqual(['Oud', 'Amber'])
    expect(fields.price).toBe(120)
    expect(fields.badge).toBeNull()
    expect(fields.is_active).toBe(true)
    expect(fields).not.toHaveProperty('stock')
  })
})

describe('fromDbOrder', () => {
  const json = {
    id: 'SL-480101', status: 'dispatched', payment_status: 'unpaid', payment_method: 'cod',
    created_at: '2026-03-01T10:00:00Z', customer_name: 'Ayesha', customer_email: 'a@x.pk', customer_phone: '03001234567',
    ship_address: '12 Rose Garden Road', ship_city: 'Lahore', subtotal: '12500', shipping_fee: '0', total: '12500',
    courier: 'TCS', tracking_number: 'TCS123', items: [{ product_id: 1, name: 'Royal Oud', price: '12500', qty: 1, size: '100ml' }],
    events: [
      { to_status: 'pending', note: 'Order placed', created_at: '2026-03-01T10:00:00Z', visible_to_customer: true },
      { to_status: null, note: 'Customer asked for evenings', created_at: '2026-03-01T11:00:00Z', visible_to_customer: false },
      { to_status: 'dispatched', note: null, created_at: '2026-03-02T09:00:00Z', visible_to_customer: true },
    ],
    receipt_printed_at: null,
  }

  it('maps the database shape onto the one the screens use', () => {
    const o = fromDbOrder(json)
    expect(o.total).toBe(12500)
    expect(o.customer).toMatchObject({ name: 'Ayesha', city: 'Lahore', payment: 'cod' })
    expect(o.items[0]).toMatchObject({ id: 1, price: 12500, qty: 1 })
    expect(o.courier).toBe('TCS')
    expect(o.trackingNumber).toBe('TCS123')
  })

  it('keeps status changes and notes apart', () => {
    const o = fromDbOrder(json)
    expect(o.timeline.map((t) => t.status)).toEqual(['pending', 'dispatched'])
    expect(o.notes).toEqual([expect.objectContaining({ note: 'Customer asked for evenings', visibleToCustomer: false })])
  })

  it('works with the lifecycle rules in camelCase', () => {
    const delivered = fromDbOrder({ ...json, status: 'delivered', delivered_at: new Date().toISOString() })
    expect(canBuyerReturn(delivered, 7)).toBe(true)
    const packed = adminActions(fromDbOrder({ ...json, status: 'dispatched' })).map((a) => a.to)
    expect(packed).toEqual(['out_for_delivery', 'delivered', 'delivery_failed'])
  })
})

describe('formatPrice', () => {
  it('formats rupees with thousands separators and no forced decimals', () => {
    expect(formatPrice(12500)).toBe('PKR 12,500')
    expect(formatPrice(173.67)).toBe('PKR 173.67')
    expect(formatPrice(0)).toBe('PKR 0')
  })
})
