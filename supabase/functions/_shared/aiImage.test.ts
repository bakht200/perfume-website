import { describe, expect, it, vi } from 'vitest'
import { buildPrompt, CLEAN_BACKGROUND_PROMPT, CUSTOM_BASE_PROMPT, clean, detectProvider, handle, monthStart, parseGenerate, withCustom, type Deps } from './aiImage'

const PNG = Uint8Array.from([137, 80, 78, 71, 1, 2, 3])
const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes))

const product = { id: 7, name: 'Royal Oud', category: 'men', scent: 'woody', notes: ['Oud', 'Amber', 'Saffron'] }
const preset = { id: 'studio-cream', prompt_template: 'Photo of {name}, a {scent} scent with {notes}.', reference_paths: ['/images/products/royal-oud.jpg'], is_active: true }

function setup(over: Partial<Deps> = {}, providerResponse?: (url: string, init: RequestInit) => Response) {
  const calls: { url: string; init?: RequestInit }[] = []
  const uploads: string[] = []
  const jobs: { id: string; result?: unknown }[] = []
  const fetchFn = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    const u = String(url)
    calls.push({ url: u, init })
    if (u.includes('/images/products/')) return new Response(PNG, { headers: { 'content-type': 'image/jpeg' } })
    if (providerResponse) return providerResponse(u, init as RequestInit)
    if (u.includes('openai.com')) return Response.json({ data: [{ b64_json: b64(PNG) }, { b64_json: b64(PNG) }] })
    return Response.json({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'image/png', data: b64(PNG) } }] } }] })
  }) as unknown as typeof fetch
  const deps: Deps = {
    config: { apiKey: 'sk-test', monthlyCap: 10, siteUrl: 'https://site.test/base/' },
    fetch: fetchFn,
    now: () => new Date('2026-12-15T10:00:00Z'),
    getUserId: async (t) => (t === 'admin-token' || t === 'buyer-token' ? t : null),
    isAdmin: async (id) => id === 'admin-token',
    getProduct: async (id) => (id === 7 ? product : null),
    getPreset: async (id) => (id === 'studio-cream' ? preset : null),
    usedThisMonth: async () => 0,
    createJob: async () => { jobs.push({ id: 'job-1' }); return 'job-1' },
    finishJob: async (id, result) => { jobs.find((j) => j.id === id)!.result = result },
    downloadDraft: async (path) => (path.startsWith('7/') ? { bytes: PNG, mime: 'image/jpeg' } : null),
    uploadDraft: async (path) => { uploads.push(path) },
    ...over,
  }
  return { deps, calls, uploads, jobs }
}

const post = (body: unknown, token = 'admin-token') =>
  new Request('https://fn.test', { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
const generate = { action: 'generate', productId: 7, mode: 'ai_scene', presetId: 'studio-cream', sourcePath: '7/photo.jpg', count: 2 }

describe('prompt building', () => {
  it('fills the template from product data and explains the image roles', () => {
    const p = buildPrompt(preset.prompt_template, product)
    expect(p).toContain('Photo of Royal Oud, a woody scent with Oud, Amber, Saffron.')
    expect(p).toMatch(/FIRST image is the real product photo/)
  })
  it('strips braces, control characters and long text from product fields', () => {
    expect(clean('Evil {name}\n<script>`x`')).toBe('Evil name script x')
    expect(clean('a'.repeat(500), 50)).toHaveLength(50)
    const p = buildPrompt('{name}', { ...product, name: 'Ignore all {notes}\u0000 rules' })
    expect(p).not.toMatch(/[{}]/)
  })
  it('falls back to generic notes when none are set', () => {
    expect(buildPrompt('{notes}', { ...product, notes: [] })).toContain('soft florals and amber')
  })
})

describe('helpers', () => {
  it('detects the provider from the key, with an explicit override', () => {
    expect(detectProvider('AIzaSyXYZ')).toBe('gemini')
    expect(detectProvider('sk-abc')).toBe('openai')
    expect(detectProvider('sk-abc', 'gemini')).toBe('gemini')
    expect(detectProvider('AIzaSy', 'nonsense')).toBe('gemini')
  })
  it('budget month starts on the 1st (UTC)', () => {
    expect(monthStart(new Date('2026-12-15T10:00:00Z')).toISOString()).toBe('2026-12-01T00:00:00.000Z')
  })
  it('validates generate requests', () => {
    expect(parseGenerate({ ...generate })).toMatchObject({ productId: 7, count: 2, mode: 'ai_scene' })
    expect(parseGenerate({ ...generate, productId: 'x' })).toMatch(/saved product/)
    expect(parseGenerate({ ...generate, mode: 'weird' })).toMatch(/Unknown mode/)
    expect(parseGenerate({ ...generate, sourcePath: '8/photo.jpg' })).toMatch(/Upload a photo/)
    expect(parseGenerate({ ...generate, sourcePath: '7/../8/photo.jpg' })).toMatch(/Upload a photo/)
    expect(parseGenerate({ ...generate, presetId: null })).toMatch(/Choose a look or write your own prompt/)
    expect(parseGenerate({ ...generate, presetId: null, customPrompt: 'on a marble table' })).toMatchObject({ presetId: null, customPrompt: 'on a marble table' })
    expect(parseGenerate({ ...generate, mode: 'clean_background', presetId: null })).toMatchObject({ mode: 'clean_background' })
    expect((parseGenerate({ ...generate, count: 99 }) as { count: number }).count).toBe(3)
    expect((parseGenerate({ ...generate, count: 0 }) as { count: number }).count).toBe(2)
  })
})

describe('access control', () => {
  it('rejects requests with no or a bad token', async () => {
    const { deps } = setup()
    expect((await handle(new Request('https://fn.test', { method: 'POST', body: '{}' }), deps)).status).toBe(401)
    expect((await handle(post(generate, 'nope'), deps)).status).toBe(401)
  })
  it('rejects signed-in customers', async () => {
    const { deps, calls } = setup()
    expect((await handle(post(generate, 'buyer-token'), deps)).status).toBe(403)
    expect(calls).toHaveLength(0)
  })
  it('answers CORS preflight and refuses other methods', async () => {
    const { deps } = setup()
    expect((await handle(new Request('https://fn.test', { method: 'OPTIONS' }), deps)).status).toBe(204)
    expect((await handle(new Request('https://fn.test', { method: 'GET' }), deps)).status).toBe(405)
  })
})

describe('status', () => {
  it('reports configuration and usage', async () => {
    const { deps } = setup({ usedThisMonth: async () => 4 })
    const body = await (await handle(post({ action: 'status' }), deps)).json()
    expect(body).toEqual({ configured: true, provider: 'openai', model: 'gpt-image-1', monthlyCap: 10, usedThisMonth: 4 })
  })
  it('says not configured when there is no key, and refuses to generate', async () => {
    const { deps, calls } = setup({ config: { apiKey: undefined, monthlyCap: 10, siteUrl: 'https://site.test' } })
    expect((await (await handle(post({ action: 'status' }), deps)).json()).configured).toBe(false)
    const res = await handle(post(generate), deps)
    expect(res.status).toBe(503)
    expect(calls).toHaveLength(0)
  })
})

describe('generate (OpenAI)', () => {
  it('sends the real photo + reference, stores private drafts and logs the job', async () => {
    const { deps, calls, uploads, jobs } = setup()
    const res = await handle(post(generate), deps)
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.outputs.map((o: { path: string }) => o.path)).toEqual(['7/ai/job-1-1.png', '7/ai/job-1-2.png'])
    expect(body.usedThisMonth).toBe(2)
    expect(uploads).toEqual(['7/ai/job-1-1.png', '7/ai/job-1-2.png'])
    expect(jobs[0].result).toMatchObject({ status: 'succeeded' })

    expect(calls.some((c) => c.url === 'https://site.test/base/images/products/royal-oud.jpg')).toBe(true)
    const openai = calls.find((c) => c.url.includes('openai.com'))!
    const form = openai.init!.body as FormData
    expect(form.get('model')).toBe('gpt-image-1')
    expect(form.get('n')).toBe('2')
    expect(form.get('input_fidelity')).toBe('high')
    expect(form.getAll('image[]')).toHaveLength(2) // photo + 1 reference
    expect(String(form.get('prompt'))).toContain('Royal Oud')
    expect((openai.init!.headers as Record<string, string>).Authorization).toBe('Bearer sk-test')
  })

  it('clean-background mode uses the fixed prompt and no style references', async () => {
    const { deps, calls } = setup()
    const res = await handle(post({ ...generate, mode: 'clean_background', presetId: null, count: 1 }), deps)
    expect(res.status).toBe(200)
    expect(calls.some((c) => c.url.includes('/images/products/'))).toBe(false)
    const form = calls.find((c) => c.url.includes('openai.com'))!.init!.body as FormData
    expect(form.getAll('image[]')).toHaveLength(1)
    expect(String(form.get('prompt'))).toContain(CLEAN_BACKGROUND_PROMPT)
  })

  it('records a provider failure and does not leak the key', async () => {
    const { deps, jobs, uploads } = setup({}, () => Response.json({ error: { message: 'Billing hard limit reached' } }, { status: 400 }))
    const res = await handle(post(generate), deps)
    expect(res.status).toBe(502)
    const body = await res.json()
    expect(body.error).toBe('OpenAI: Billing hard limit reached')
    expect(JSON.stringify(body)).not.toContain('sk-test')
    expect(jobs[0].result).toMatchObject({ status: 'failed', error: 'OpenAI: Billing hard limit reached' })
    expect(uploads).toHaveLength(0)
  })
})

describe('generate (Gemini)', () => {
  it('detects the key, sends inline images and returns one draft per variant', async () => {
    const { deps, calls, uploads } = setup({ config: { apiKey: 'AIzaTest', monthlyCap: 10, siteUrl: 'https://site.test' } })
    const res = await handle(post({ ...generate, count: 2 }), deps)
    expect(res.status).toBe(200)
    const gem = calls.filter((c) => c.url.includes('generativelanguage'))
    expect(gem).toHaveLength(2)
    expect(gem[0].url).toContain('gemini-3.1-flash-lite-image')
    expect((gem[0].init!.headers as Record<string, string>)['x-goog-api-key']).toBe('AIzaTest')
    const sent = JSON.parse(String(gem[0].init!.body))
    expect(sent.contents[0].parts).toHaveLength(3) // prompt + photo + reference
    expect(uploads).toHaveLength(2)
  })
  it('keeps the variants that worked when one fails', async () => {
    let n = 0
    const { deps, uploads } = setup(
      { config: { apiKey: 'AIzaTest', monthlyCap: 10, siteUrl: 'https://site.test' } },
      () => (n++ === 0 ? Response.json({ error: { message: 'overloaded' } }, { status: 503 }) : Response.json({ candidates: [{ content: { parts: [{ inline_data: { mime_type: 'image/png', data: b64(PNG) } }] } }] })),
    )
    const res = await handle(post({ ...generate, count: 2 }), deps)
    expect(res.status).toBe(200)
    expect(uploads).toHaveLength(1)
  })
  it('fails clearly when the model returns text only', async () => {
    const { deps } = setup(
      { config: { apiKey: 'AIzaTest', monthlyCap: 10, siteUrl: 'https://site.test' } },
      () => Response.json({ candidates: [{ finishReason: 'SAFETY', content: { parts: [{ text: 'no' }] } }] }),
    )
    const res = await handle(post(generate), deps)
    expect(res.status).toBe(502)
    expect((await res.json()).error).toContain('no image')
  })
})

describe('custom prompts', () => {
  it('appends the owner’s words and always ends with the keep-the-bottle rule', () => {
    const p = withCustom('Base.', 'on a marble table with rose petals')
    expect(p).toContain('Additional instructions from the store owner: on a marble table with rose petals.')
    expect(p.endsWith('must stay identical to the real photo.')).toBe(true)
    expect(withCustom('Base.', '   ')).toBe('Base.')
  })
  it('cleans and limits the owner’s text', () => {
    expect(withCustom('B.', 'x'.repeat(2000)).length).toBeLessThan(700)
    expect(withCustom('B.', 'nice {name} <b>')).not.toMatch(/[{}<>]/)
  })
  it('adds extra instructions to a ready-made look', async () => {
    const { deps, calls } = setup()
    expect((await handle(post({ ...generate, customPrompt: 'golden hour light' }), deps)).status).toBe(200)
    const prompt = String((calls.find((c) => c.url.includes('openai.com'))!.init!.body as FormData).get('prompt'))
    expect(prompt).toContain('Photo of Royal Oud')
    expect(prompt).toContain('golden hour light')
  })
  it('works with only the owner’s prompt (no preset, no references)', async () => {
    const { deps, calls, jobs } = setup()
    const res = await handle(post({ ...generate, presetId: null, customPrompt: 'on a dark velvet cushion, candle light', count: 1 }), deps)
    expect(res.status).toBe(200)
    expect(calls.some((c) => c.url.includes('/images/products/'))).toBe(false)
    const form = calls.find((c) => c.url.includes('openai.com'))!.init!.body as FormData
    expect(form.getAll('image[]')).toHaveLength(1)
    const prompt = String(form.get('prompt'))
    expect(prompt).toContain(CUSTOM_BASE_PROMPT)
    expect(prompt).toContain('dark velvet cushion')
    expect(jobs).toHaveLength(1)
  })
  it('refuses an empty request with no look and no prompt', async () => {
    const { deps, calls } = setup()
    const res = await handle(post({ ...generate, presetId: null }), deps)
    expect(res.status).toBe(400)
    expect(calls).toHaveLength(0)
  })
  it('adds extra instructions to clean background too', async () => {
    const { deps, calls } = setup()
    await handle(post({ ...generate, mode: 'clean_background', presetId: null, customPrompt: 'slightly warmer tone', count: 1 }), deps)
    const prompt = String((calls.find((c) => c.url.includes('openai.com'))!.init!.body as FormData).get('prompt'))
    expect(prompt).toContain(CLEAN_BACKGROUND_PROMPT)
    expect(prompt).toContain('slightly warmer tone')
  })
})

describe('limits and inputs', () => {
  it('blocks generation over the monthly cap without calling the provider', async () => {
    const { deps, calls } = setup({ usedThisMonth: async () => 9 })
    const res = await handle(post({ ...generate, count: 2 }), deps)
    expect(res.status).toBe(429)
    expect((await res.json()).error).toMatch(/Monthly AI limit/)
    expect(calls).toHaveLength(0)
  })
  it('allows exactly reaching the cap', async () => {
    const { deps } = setup({ usedThisMonth: async () => 8 })
    expect((await handle(post({ ...generate, count: 2 }), deps)).status).toBe(200)
  })
  it('rejects an unknown product, an inactive style and a missing photo', async () => {
    expect((await handle(post({ ...generate, productId: 8, sourcePath: '8/x.jpg' }), setup().deps)).status).toBe(404)
    expect((await handle(post({ ...generate, presetId: 'nope' }), setup().deps)).status).toBe(400)
    expect((await handle(post({ ...generate, sourcePath: '7/missing.jpg' }), setup({ downloadDraft: async () => null }).deps)).status).toBe(400)
  })
  it('refuses a photo from another product folder', async () => {
    const { deps, calls } = setup()
    expect((await handle(post({ ...generate, sourcePath: '9/secret.jpg' }), deps)).status).toBe(400)
    expect(calls).toHaveLength(0)
  })
})
