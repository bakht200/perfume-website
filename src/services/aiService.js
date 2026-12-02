// AI photo studio client.
// Backend mode: calls the `ai-product-image` Edge Function (it holds the provider key; the browser never sees it).
// Demo mode: no AI runs — the uploaded photo is handed back unchanged so the screens can be tried and tested.
import { db, unwrap, useBackend } from '../lib/backend'
import { invalidateCatalog } from './productService'

const FN = 'ai-product-image'
const DRAFTS = 'ai-drafts'
const IMAGES = 'product-images'

export const AI_MODES = [
  { id: 'ai_scene', label: 'Studio style', hint: 'Places your bottle into one of our house photo styles.' },
  { id: 'clean_background', label: 'Clean background', hint: 'Keeps the bottle as is, on our cream backdrop. Safest option.' },
]

const DEMO_PRESETS = [
  { id: 'studio-cream', name: 'Studio Cream', description: 'Plain warm cream backdrop — the main catalogue look.' },
  { id: 'notes-still-life', name: 'Notes Still-life', description: 'Cream backdrop with props from the perfume’s notes.' },
  { id: 'lifestyle', name: 'Lifestyle', description: 'Elegant scene for banners and the home page.' },
]

async function invoke(body) {
  const { data, error } = await db().functions.invoke(FN, { body })
  if (!error) return data
  let message = ''
  try { message = (await error.context.json()).error } catch { /* no JSON body */ }
  if (!message) message = error.context?.status === 404 ? 'The AI studio has not been set up on the server yet.' : 'Could not reach the AI studio. Please try again.'
  throw new Error(message)
}

// { configured, provider, model, monthlyCap, usedThisMonth }
export async function getAiStatus() {
  if (!useBackend) return { configured: true, demo: true, provider: 'demo', monthlyCap: 200, usedThisMonth: 0 }
  return invoke({ action: 'status' })
}

export async function listStylePresets() {
  if (!useBackend) return DEMO_PRESETS
  return unwrap(await db().from('ai_style_presets').select('id, name, description').eq('is_active', true).order('sort_order'))
}

// Stores the real bottle photo (a compressed JPEG data URL) privately and returns its path.
export async function uploadSourcePhoto(productId, dataUrl) {
  if (!useBackend) return dataUrl
  const blob = await (await fetch(dataUrl)).blob()
  const path = `${productId}/src/${crypto.randomUUID()}.jpg`
  const { error } = await db().storage.from(DRAFTS).upload(path, blob, { contentType: 'image/jpeg', upsert: false })
  if (error) throw new Error(error.message)
  return path
}

// -> { jobId, outputs: [{ path }], usedThisMonth, monthlyCap }
export async function generateImages({ productId, mode, presetId, customPrompt = '', sourcePath, count }) {
  if (!useBackend) {
    await new Promise((r) => setTimeout(r, 400))
    return { jobId: crypto.randomUUID(), demo: true, outputs: Array.from({ length: count }, () => ({ path: sourcePath })), usedThisMonth: 0, monthlyCap: 200 }
  }
  return invoke({ action: 'generate', productId, mode, presetId: mode === 'ai_scene' ? presetId || null : null, customPrompt, sourcePath, count })
}

// Short-lived links so the admin can look at the private drafts.
export async function getDraftUrls(paths) {
  if (!useBackend) return Object.fromEntries(paths.map((p) => [p, p]))
  if (!paths.length) return {}
  const rows = unwrap(await db().storage.from(DRAFTS).createSignedUrls(paths, 3600))
  return Object.fromEntries(rows.filter((r) => r.signedUrl).map((r) => [r.path, r.signedUrl]))
}

// Publishes a draft as the product's main photo. The file is copied exactly as the AI made it (no re-encoding).
// Older photos stay on file. Demo mode only returns the picture; the form must still be saved.
export async function approveDraft({ productId, path, jobId, alt }) {
  if (!useBackend) return { url: path, saved: false }
  const { data: draft, error } = await db().storage.from(DRAFTS).download(path)
  if (error || !draft) throw new Error('Could not load that draft.')
  const ext = (path.split('.').pop() || 'png').toLowerCase()
  const storagePath = `${productId}/ai-${crypto.randomUUID()}.${ext}`
  const up = await db().storage.from(IMAGES).upload(storagePath, draft, { contentType: draft.type || 'image/png', upsert: false })
  if (up.error) throw new Error(up.error.message)
  const url = db().storage.from(IMAGES).getPublicUrl(storagePath).data.publicUrl
  unwrap(await db().from('product_images').update({ is_primary: false }).eq('product_id', productId).eq('is_primary', true))
  unwrap(await db().from('product_images').insert({ product_id: productId, storage_path: storagePath, url, alt, is_primary: true, sort_order: 0, source: 'ai', ai_job_id: jobId }))
  invalidateCatalog()
  return { url, saved: true }
}
