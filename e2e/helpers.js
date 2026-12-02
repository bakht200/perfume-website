// Test data for the admin screens (browser-storage orders) and a way to sign in without the login form.
const day = 86400000

const item = (name, price, qty = 1, extra = {}) => ({ id: name, slug: name.toLowerCase().replace(/ /g, '-'), name, price, qty, size: '100ml', ...extra })
const customer = (name, city, payment = 'cod') => ({ name, email: `${name.split(' ')[0].toLowerCase()}@example.com`, phone: '03001234567', address: '12 Rose Garden Road', city, payment })

export function seedOrders(now = new Date()) {
  const iso = (ms = 0) => new Date(now.getTime() - ms).toISOString()
  const mk = (id, status, ms, items, cust, shipping, extra = {}) => {
    const subtotal = items.reduce((n, i) => n + i.price * i.qty, 0)
    return {
      id, status, createdAt: iso(ms), items, customer: cust, payment: cust.payment, subtotal, shipping, total: subtotal + shipping,
      timeline: [{ status: 'pending', at: iso(ms), note: 'Order placed' }], ...extra,
    }
  }
  return [
    // this week
    mk('SL-T-1', 'confirmed', 0, [item('Royal Oud', 120), item('Velvet Musk', 105, 2)], customer('Ayesha Khan', 'Lahore'), 0),
    mk('SL-T-2', 'dispatched', 0, [item('Rose Reverie', 95)], customer('Omar Farooq', 'Karachi'), 8, { courier: 'TCS', trackingNumber: 'TCS123' }),
    mk('SL-T-3', 'delivered', 0, [item('Citrus Bloom', 80)], customer('Sara Ahmed', 'Lahore'), 8),
    mk('SL-T-4', 'cancelled', 0, [item('Noir Leather', 500)], customer('=SUM(1+1)', 'Islamabad'), 0),
    // the same weekday last week → always inside the previous week
    mk('SL-T-5', 'delivered', 7 * day, [item('Amber Nights', 100)], customer('Bilal Rashid', 'Lahore', 'card'), 0),
  ]
}

// Signs in as admin and loads the seeded orders (visit any page first so localStorage exists).
export async function loginWithOrders(page, orders = seedOrders()) {
  await page.goto('/')
  await page.evaluate((data) => {
    localStorage.setItem('shah-legacy-orders', JSON.stringify(data))
    localStorage.setItem('shah-legacy-admin', JSON.stringify({ email: 'admin@shahlegacy.com', name: 'Store Admin', at: new Date().toISOString() }))
  }, orders)
}
