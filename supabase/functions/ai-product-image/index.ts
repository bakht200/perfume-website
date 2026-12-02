// Edge Function: ai-product-image
// Admin-only. Restyles a real bottle photo with an image model and stores the results as private drafts.
// Secrets (set in Supabase → Edge Functions → Secrets, never in the website):
//   AI_IMAGE_API_KEY        required  OpenAI ("sk-…") or Google AI Studio ("AIza…") key
//   AI_PROVIDER             optional  "openai" | "gemini" (auto-detected from the key)
//   AI_IMAGE_MODEL          optional  overrides the default model
//   AI_MONTHLY_IMAGE_CAP    optional  default 200
//   SITE_URL                optional  where style reference images are served from
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided automatically by Supabase.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { guessMime, handle, type Deps } from '../_shared/aiImage.ts'

const env = (k: string) => Deno.env.get(k) || undefined

const db = createClient(env('SUPABASE_URL')!, env('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } })

const deps: Deps = {
  config: {
    apiKey: env('AI_IMAGE_API_KEY'),
    provider: env('AI_PROVIDER'),
    model: env('AI_IMAGE_MODEL'),
    monthlyCap: Number(env('AI_MONTHLY_IMAGE_CAP')) || 200,
    siteUrl: env('SITE_URL') ?? 'https://bakht200.github.io/perfume-website',
  },
  fetch,
  now: () => new Date(),

  async getUserId(token) {
    const { data, error } = await db.auth.getUser(token)
    return error ? null : data.user?.id ?? null
  },
  async isAdmin(userId) {
    const { data } = await db.from('profiles').select('role').eq('id', userId).maybeSingle()
    return data?.role === 'admin'
  },
  async getProduct(id) {
    const { data } = await db.from('products').select('id, name, category, scent, notes').eq('id', id).maybeSingle()
    return data
  },
  async getPreset(id) {
    const { data } = await db.from('ai_style_presets').select('id, prompt_template, reference_paths, is_active').eq('id', id).maybeSingle()
    return data
  },
  async usedThisMonth(since) {
    const { data, error } = await db.from('ai_image_jobs').select('image_count').eq('status', 'succeeded').gte('created_at', since.toISOString())
    if (error) throw new Error(error.message)
    return (data ?? []).reduce((sum, r) => sum + (r.image_count ?? 0), 0)
  },
  async createJob(job) {
    const { data, error } = await db.from('ai_image_jobs').insert({
      product_id: job.productId, mode: job.mode, preset_id: job.presetId, source_path: job.sourcePath,
      prompt: job.prompt, model: job.model, status: 'running', actor_id: job.actorId,
    }).select('id').single()
    if (error) throw new Error(error.message)
    return data.id
  },
  async finishJob(id, result) {
    await db.from('ai_image_jobs').update({
      status: result.status, outputs: result.outputs ?? [], image_count: result.outputs?.length ?? 0,
      error: result.error ?? null, finished_at: new Date().toISOString(),
    }).eq('id', id)
  },
  async downloadDraft(path) {
    const { data, error } = await db.storage.from('ai-drafts').download(path)
    if (error || !data) return null
    return { bytes: new Uint8Array(await data.arrayBuffer()), mime: data.type || guessMime(path) }
  },
  async uploadDraft(path, image) {
    const { error } = await db.storage.from('ai-drafts').upload(path, image.bytes, { contentType: image.mime, upsert: true })
    if (error) throw new Error(error.message)
  },
}

Deno.serve((req) => handle(req, deps))
