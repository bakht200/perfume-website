// Data-access layer for the "Create your own" feature.
// Today: options come from /data and requests persist in localStorage.
// Phase 4/5: swap the bodies for Supabase (`blend_options`, `perfume_requests` tables,
// Storage bucket for reference images) — pages stay unchanged.
import {
  blendFamilies, noteLayers, blendSizes, blendStrengths, blendBottles, blendExtras, requestBudgets, requestSizes,
} from '../data/custom'

const REQUESTS_KEY = 'shah-legacy-requests'
const delay = (value, ms = 150) => new Promise((resolve) => setTimeout(() => resolve(value), ms))

export async function getBlendOptions() {
  return delay({ families: blendFamilies, layers: noteLayers, sizes: blendSizes, strengths: blendStrengths, bottles: blendBottles, extras: blendExtras })
}

export async function getRequestOptions() {
  return delay({ budgets: requestBudgets, sizes: requestSizes })
}

// Pure, synchronous price calculator used for the live quote.
// config: { familyId, notes:{top,heart,base}, sizeId, strengthId, bottleId, engraving, giftWrap }
export function quoteBlend(config) {
  const size = blendSizes.find((s) => s.id === config.sizeId) ?? blendSizes[1]
  const strength = blendStrengths.find((s) => s.id === config.strengthId) ?? blendStrengths[1]
  const bottle = blendBottles.find((b) => b.id === config.bottleId) ?? blendBottles[0]
  const selected = Object.values(config.notes ?? {}).flat()
  const premiumCount = Object.values(noteLayers)
    .flatMap((l) => l.notes)
    .filter((n) => n.premium && selected.includes(n.name)).length

  const lines = [{ label: `${size.label} · ${strength.name}`, amount: Math.round(size.price * strength.mult) }]
  if (premiumCount) lines.push({ label: `Premium ${premiumCount > 1 ? 'notes' : 'note'}`, amount: premiumCount * blendExtras.premiumNote })
  if (bottle.price) lines.push({ label: bottle.name, amount: bottle.price })
  if (config.engraving?.trim()) lines.push({ label: 'Bottle engraving', amount: blendExtras.engraving })
  if (config.giftWrap) lines.push({ label: 'Gift wrapping', amount: blendExtras.giftWrap })
  return { lines, total: lines.reduce((n, l) => n + l.amount, 0) }
}

export const REQUESTS_KEY_NAME = REQUESTS_KEY
const readRequests = () => {
  try {
    return JSON.parse(localStorage.getItem(REQUESTS_KEY)) ?? []
  } catch {
    return []
  }
}
const writeRequests = (list) => {
  try {
    localStorage.setItem(REQUESTS_KEY, JSON.stringify(list))
  } catch {
    throw new Error('Browser storage is full.')
  }
}

// payload: { perfumeName, brand, website, size, quantity, budget, name, email, phone, notes }
export async function createPerfumeRequest(payload) {
  const now = new Date().toISOString()
  const record = {
    id: `REQ-${Date.now().toString().slice(-6)}`,
    status: 'received',
    createdAt: now,
    quotePrice: null,
    timeline: [{ status: 'received', at: now, note: 'Request submitted' }],
    ...payload,
  }
  writeRequests([record, ...readRequests()])
  return delay(record, 600)
}

export async function getPerfumeRequests() {
  return delay(readRequests(), 100)
}

export async function getPerfumeRequest(id) {
  return delay(readRequests().find((r) => r.id === id) ?? null, 60)
}

// Admin: set status / quote. Customer: accept or cancel. `note` is recorded in the timeline only.
export async function updatePerfumeRequest(id, patch) {
  const { note = '', ...rest } = patch
  const at = new Date().toISOString()
  writeRequests(
    readRequests().map((r) => {
      if (r.id !== id) return r
      const statusChanged = rest.status && rest.status !== r.status
      return {
        ...r,
        ...rest,
        timeline: statusChanged || note ? [...(r.timeline ?? []), { status: rest.status ?? r.status, at, note }] : r.timeline,
      }
    }),
  )
  return delay(true, 100)
}

export async function cancelPerfumeRequest(id) {
  return updatePerfumeRequest(id, { status: 'cancelled', note: 'Cancelled by customer' })
}

export async function acceptPerfumeQuote(id) {
  return updatePerfumeRequest(id, { status: 'approved', note: 'Quote accepted by customer' })
}
