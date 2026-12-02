// AI product-image studio: all the decisions live here so they can be unit-tested without Deno or a network.
// The Edge Function (../ai-product-image/index.ts) only wires real Supabase clients and fetch into `handle()`.
//
// Principle: the AI restyles a REAL photo of the bottle, it never invents the product.

export type Mode = 'ai_scene' | 'clean_background'
export type Provider = 'openai' | 'gemini'

export interface Config {
  apiKey: string | undefined
  provider?: string // optional override: 'openai' | 'gemini'
  model?: string // optional override of the provider's default model
  monthlyCap: number
  siteUrl: string // where the style reference images (/images/...) are served from
}

export interface ImageBytes {
  bytes: Uint8Array
  mime: string
}

export interface Product {
  id: number
  name: string
  category: string | null
  scent: string | null
  notes: string[] | null
}

export interface Preset {
  id: string
  prompt_template: string
  reference_paths: string[]
  is_active: boolean
}

export interface Deps {
  config: Config
  fetch: typeof fetch
  now: () => Date
  getUserId: (token: string) => Promise<string | null>
  isAdmin: (userId: string) => Promise<boolean>
  getProduct: (id: number) => Promise<Product | null>
  getPreset: (id: string) => Promise<Preset | null>
  usedThisMonth: (since: Date) => Promise<number>
  createJob: (job: { productId: number; mode: Mode; presetId: string | null; sourcePath: string; prompt: string; model: string; actorId: string }) => Promise<string>
  finishJob: (id: string, result: { status: 'succeeded' | 'failed'; outputs?: { path: string; mime: string }[]; error?: string }) => Promise<void>
  downloadDraft: (path: string) => Promise<ImageBytes | null>
  uploadDraft: (path: string, image: ImageBytes) => Promise<void>
}

export const DEFAULT_MODELS: Record<Provider, string> = { openai: 'gpt-image-1', gemini: 'gemini-3.1-flash-lite-image' }
export const MAX_VARIANTS = 3
export const MAX_CUSTOM = 400

export const CLEAN_BACKGROUND_PROMPT =
  'Professional e-commerce product photo. Take the perfume bottle from the first image and cut it out cleanly. ' +
  'Keep the bottle, cap, glass colour, proportions and label EXACTLY as in the photo; do not redraw, restyle or add text. ' +
  'Place it centred on a seamless warm cream background (#fffcf8 fading to #efe4d4) with a soft, natural contact shadow. ' +
  'Bottle fills about 60% of the frame height. Portrait orientation. No props, no text, no watermark.'

// Used when the store owner writes their own prompt instead of picking a ready-made look.
export const CUSTOM_BASE_PROMPT =
  'Professional e-commerce photograph of the perfume bottle from the first image. Keep the bottle, cap, glass colour, proportions and label EXACTLY as in the photo; do not redraw, restyle or add text to it. ' +
  'Portrait orientation, no text, no watermark. Create the scene and style the store owner describes.'

const KEEP_BOTTLE = ' Whatever else is requested, the bottle, cap and label must stay identical to the real photo.'

const IMAGE_ROLES =
  'The FIRST image is the real product photo to use. Any further images are style references only: copy their lighting, ' +
  'backdrop and mood, but never copy or add the products shown in them. '

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

/* ---------- pure helpers ---------- */

// Keep product text short and free of template/control characters before it goes into a prompt.
export function clean(value: unknown, max = 120): string {
  return String(value ?? '')
    .replace(/[\u0000-\u001f\u007f{}<>`]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)
}

// Adds the owner's own words to a prompt. Short, plain text only; the "keep the bottle" rule always comes last.
export function withCustom(prompt: string, custom: string): string {
  const text = clean(custom, MAX_CUSTOM)
  return text ? `${prompt} Additional instructions from the store owner: ${text}.${KEEP_BOTTLE}` : prompt
}

export function buildPrompt(template: string, product: Pick<Product, 'name' | 'category' | 'scent' | 'notes'>): string {
  const notes = (product.notes ?? []).map((n) => clean(n, 40)).filter(Boolean).join(', ') || 'soft florals and amber'
  const values: Record<string, string> = {
    name: clean(product.name),
    scent: clean(product.scent) || 'luxury',
    category: clean(product.category) || 'unisex',
    notes,
  }
  return IMAGE_ROLES + template.replace(/\{(name|scent|category|notes)\}/g, (_m, k: string) => values[k])
}

export function detectProvider(apiKey: string, override?: string): Provider {
  const o = (override ?? '').trim().toLowerCase()
  if (o === 'openai' || o === 'gemini') return o
  return apiKey.startsWith('AIza') ? 'gemini' : 'openai'
}

export function monthStart(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
}

export function toBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  return btoa(binary)
}

export function fromBase64(b64: string): Uint8Array {
  const binary = atob(b64)
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i)
  return out
}

export function extFor(mime: string): string {
  return mime === 'image/jpeg' ? 'jpg' : mime === 'image/webp' ? 'webp' : 'png'
}

export function guessMime(path: string): string {
  const p = path.toLowerCase()
  return p.endsWith('.png') ? 'image/png' : p.endsWith('.webp') ? 'image/webp' : 'image/jpeg'
}

export interface GenerateRequest {
  productId: number
  mode: Mode
  presetId: string | null
  customPrompt: string
  sourcePath: string
  count: number
}

// Returns the cleaned request or an error message for the admin.
export function parseGenerate(body: Record<string, unknown>): GenerateRequest | string {
  const productId = Number(body.productId)
  if (!Number.isInteger(productId) || productId <= 0) return 'Choose a saved product first.'
  const mode = body.mode
  if (mode !== 'ai_scene' && mode !== 'clean_background') return 'Unknown mode.'
  const sourcePath = typeof body.sourcePath === 'string' ? body.sourcePath : ''
  // The photo must live in this product's folder of the private drafts bucket.
  if (!sourcePath.startsWith(`${productId}/`) || sourcePath.includes('..') || sourcePath.length > 200) return 'Upload a photo of the bottle first.'
  const presetId = typeof body.presetId === 'string' && body.presetId ? body.presetId : null
  const customPrompt = clean(body.customPrompt, MAX_CUSTOM)
  if (mode === 'ai_scene' && !presetId && !customPrompt) return 'Choose a look or write your own prompt.'
  const count = Math.min(MAX_VARIANTS, Math.max(1, Math.round(Number(body.count) || 2)))
  return { productId, mode, presetId, customPrompt, sourcePath, count }
}

/* ---------- providers ---------- */

// Each adapter returns up to `count` generated images, or throws with a message that is safe to show.
async function callOpenAI(d: Deps, model: string, prompt: string, inputs: ImageBytes[], count: number): Promise<ImageBytes[]> {
  const form = new FormData()
  form.append('model', model)
  form.append('prompt', prompt)
  form.append('n', String(count))
  form.append('size', '1024x1536') // portrait
  form.append('quality', 'medium')
  if (model.startsWith('gpt-image-1')) form.append('input_fidelity', 'high') // keep the real bottle intact
  inputs.forEach((img, i) => form.append('image[]', new Blob([img.bytes], { type: img.mime }), `input-${i}.${extFor(img.mime)}`))

  const res = await d.fetch('https://api.openai.com/v1/images/edits', {
    method: 'POST',
    headers: { Authorization: `Bearer ${d.config.apiKey}` },
    body: form,
    signal: AbortSignal.timeout(130_000),
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(`OpenAI: ${clean(json?.error?.message ?? res.statusText, 300)}`)
  const out = (json.data ?? []).filter((x: { b64_json?: string }) => x?.b64_json).map((x: { b64_json: string }) => ({ bytes: fromBase64(x.b64_json), mime: 'image/png' }))
  if (!out.length) throw new Error('OpenAI returned no image.')
  return out
}

async function callGemini(d: Deps, model: string, prompt: string, inputs: ImageBytes[], count: number): Promise<ImageBytes[]> {
  const parts = [{ text: prompt }, ...inputs.map((img) => ({ inlineData: { mimeType: img.mime, data: toBase64(img.bytes) } }))]
  const one = async (): Promise<ImageBytes> => {
    const res = await d.fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'x-goog-api-key': String(d.config.apiKey), 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ role: 'user', parts }], generationConfig: { responseModalities: ['IMAGE', 'TEXT'] } }),
      signal: AbortSignal.timeout(130_000),
    })
    const json = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(`Gemini: ${clean(json?.error?.message ?? res.statusText, 300)}`)
    const candidate = json?.candidates?.[0]
    const inline = (candidate?.content?.parts ?? []).map((p: Record<string, { data?: string; mimeType?: string; mime_type?: string }>) => p.inlineData ?? p.inline_data).find((x: { data?: string } | undefined) => x?.data)
    if (!inline?.data) throw new Error(`Gemini returned no image${candidate?.finishReason ? ` (${clean(candidate.finishReason, 40)})` : ''}.`)
    return { bytes: fromBase64(inline.data), mime: inline.mimeType ?? inline.mime_type ?? 'image/png' }
  }
  const settled = await Promise.allSettled(Array.from({ length: count }, one))
  const ok = settled.flatMap((s) => (s.status === 'fulfilled' ? [s.value] : []))
  if (!ok.length) {
    const first = settled.find((s) => s.status === 'rejected') as PromiseRejectedResult | undefined
    throw new Error(first?.reason?.message ?? 'Gemini returned no image.')
  }
  return ok
}

export function generateImages(d: Deps, provider: Provider, model: string, prompt: string, inputs: ImageBytes[], count: number) {
  return provider === 'gemini' ? callGemini(d, model, prompt, inputs, count) : callOpenAI(d, model, prompt, inputs, count)
}

/* ---------- request handler ---------- */

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

export async function handle(req: Request, d: Deps): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS })
  if (req.method !== 'POST') return json(405, { error: 'Use POST.' })

  // 1. Only signed-in admins.
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  const userId = token ? await d.getUserId(token) : null
  if (!userId) return json(401, { error: 'Please sign in again.' })
  if (!(await d.isAdmin(userId))) return json(403, { error: 'Only admins can use the AI studio.' })

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null
  if (!body || typeof body !== 'object') return json(400, { error: 'Invalid request.' })

  const apiKey = d.config.apiKey?.trim()
  const provider = apiKey ? detectProvider(apiKey, d.config.provider) : null
  const model = provider ? d.config.model?.trim() || DEFAULT_MODELS[provider] : null
  const since = monthStart(d.now())
  const used = await d.usedThisMonth(since)

  if (body.action === 'status') {
    return json(200, { configured: Boolean(apiKey), provider, model, monthlyCap: d.config.monthlyCap, usedThisMonth: used })
  }
  if (body.action !== 'generate') return json(400, { error: 'Unknown action.' })

  if (!apiKey || !provider || !model) return json(503, { error: 'AI images are not connected yet: the provider key has not been added on the server.' })

  const req2 = parseGenerate(body)
  if (typeof req2 === 'string') return json(400, { error: req2 })

  // 2. Monthly budget.
  if (used + req2.count > d.config.monthlyCap) {
    return json(429, { error: `Monthly AI limit reached (${used} of ${d.config.monthlyCap} images used). It resets on the 1st.`, usedThisMonth: used, monthlyCap: d.config.monthlyCap })
  }

  // 3. Gather the product, the style, the real photo and the style references.
  const product = await d.getProduct(req2.productId)
  if (!product) return json(404, { error: 'Product not found.' })

  let template = CLEAN_BACKGROUND_PROMPT
  let references: string[] = []
  if (req2.mode === 'ai_scene' && req2.presetId) {
    const preset = await d.getPreset(req2.presetId)
    if (!preset || !preset.is_active) return json(400, { error: 'That style is not available.' })
    template = preset.prompt_template
    references = (preset.reference_paths ?? []).slice(0, 2)
  }
  const source = await d.downloadDraft(req2.sourcePath)
  if (!source) return json(400, { error: 'Could not find the uploaded photo. Upload it again.' })

  const inputs: ImageBytes[] = [source]
  const base = d.config.siteUrl.replace(/\/+$/, '')
  for (const path of references) {
    if (!path.startsWith('/images/')) continue
    try {
      const r = await d.fetch(`${base}${path}`)
      if (r.ok) inputs.push({ bytes: new Uint8Array(await r.arrayBuffer()), mime: r.headers.get('content-type')?.split(';')[0] || guessMime(path) })
    } catch { /* a missing reference only makes the style less exact */ }
  }

  let prompt: string
  if (req2.mode === 'clean_background') prompt = withCustom(template, req2.customPrompt)
  else if (req2.presetId) prompt = withCustom(buildPrompt(template, product), req2.customPrompt)
  else prompt = IMAGE_ROLES + withCustom(CUSTOM_BASE_PROMPT, req2.customPrompt)
  const jobId = await d.createJob({ productId: product.id, mode: req2.mode, presetId: req2.presetId, sourcePath: req2.sourcePath, prompt, model, actorId: userId })

  // 4. Generate, store the drafts privately, log the result.
  try {
    const images = await generateImages(d, provider, model, prompt, inputs, req2.count)
    const outputs: { path: string; mime: string }[] = []
    for (const [i, img] of images.entries()) {
      const path = `${product.id}/ai/${jobId}-${i + 1}.${extFor(img.mime)}`
      await d.uploadDraft(path, img)
      outputs.push({ path, mime: img.mime })
    }
    await d.finishJob(jobId, { status: 'succeeded', outputs })
    return json(200, { jobId, outputs, usedThisMonth: used + outputs.length, monthlyCap: d.config.monthlyCap })
  } catch (err) {
    const message = clean((err as Error).message, 300) || 'The image provider failed.'
    await d.finishJob(jobId, { status: 'failed', error: message })
    return json(502, { error: message, jobId })
  }
}
