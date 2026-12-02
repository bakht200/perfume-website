// Converts database rows (snake_case, numeric strings) into the shapes the UI already uses (camelCase).
// Keeps pages independent of the database column names.

const money = (n) => Number(n ?? 0)

export function fromDbProduct(row) {
  const images = [...(row.product_images ?? [])].sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order)
  return {
    id: Number(row.id),
    slug: row.slug,
    name: row.name,
    description: row.description ?? '',
    category: row.category,
    scent: row.scent,
    price: money(row.price),
    size: row.size ?? '',
    rating: money(row.rating),
    badge: row.badge ?? null,
    image: row.image_url ?? images[0]?.url ?? '',
    images: images.map((i) => ({ url: i.url, alt: i.alt ?? '' })),
    notes: row.notes ?? [],
    stock: Number(row.stock ?? 0),
    isActive: Boolean(row.is_active) && !row.archived_at,
    createdAt: row.created_at,
  }
}

// Fields a product save may write. Stock is never written here (see adjust_stock), nor the images.
export function toDbProductFields(input) {
  return {
    name: input.name.trim(),
    slug: input.slug,
    description: input.description?.trim() ?? '',
    category: input.category,
    scent: input.scent,
    price: money(input.price),
    size: input.size?.trim() || null,
    badge: input.badge || null,
    notes: (input.notes ?? []).map((n) => n.trim()).filter(Boolean),
    is_active: input.isActive !== false,
  }
}

export function fromDbScent(row) {
  return { id: row.id, name: row.name, blurb: row.blurb ?? '', image: row.image_url ?? '' }
}

export function fromDbOrder(o) {
  const events = o.events ?? []
  return {
    id: o.id,
    status: o.status,
    paymentStatus: o.payment_status,
    payment: o.payment_method,
    createdAt: o.created_at,
    updatedAt: o.updated_at,
    items: (o.items ?? []).map((i) => ({
      id: i.product_id,
      slug: i.slug,
      name: i.name,
      price: money(i.price),
      qty: i.qty,
      size: i.size ?? '',
      image: i.image ?? '',
    })),
    subtotal: money(o.subtotal),
    shipping: money(o.shipping_fee),
    total: money(o.total),
    currency: o.currency,
    customer: {
      name: o.customer_name,
      email: o.customer_email,
      phone: o.customer_phone,
      address: o.ship_address,
      city: o.ship_city,
      postalCode: o.ship_postal_code ?? '',
      notes: o.ship_notes ?? '',
      payment: o.payment_method,
    },
    courier: o.courier ?? '',
    trackingNumber: o.tracking_number ?? '',
    trackingUrl: o.tracking_url ?? '',
    deliveryAttempts: o.delivery_attempts ?? 0,
    confirmedAt: o.confirmed_at ?? null,
    dispatchedAt: o.dispatched_at ?? null,
    deliveredAt: o.delivered_at ?? null,
    cancelledAt: o.cancelled_at ?? null,
    cancelledReason: o.cancelled_reason ?? '',
    receiptPrintedAt: o.receipt_printed_at ?? null,
    adminNotes: o.admin_notes ?? '',
    // Status changes, oldest first. Plain notes are kept separately.
    timeline: events.filter((e) => e.to_status).map((e) => ({ status: e.to_status, at: e.created_at, note: e.note ?? '' })),
    notes: events.filter((e) => !e.to_status && e.note).map((e) => ({ at: e.created_at, note: e.note, visibleToCustomer: e.visible_to_customer })),
  }
}
