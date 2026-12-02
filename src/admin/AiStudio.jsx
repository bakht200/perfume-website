import { useRef, useState } from 'react'
import Icon from '../components/ui/Icon'
import { fileToDataUrl } from '../lib/image'
import { useAsync } from '../lib/useAsync'
import { AI_MODES, approveDraft, generateImages, getAiStatus, getDraftUrls, listStylePresets, uploadSourcePhoto } from '../services/aiService'

// AI photo studio for one saved product: real bottle photo in, on-brand variants out. Nothing is published until approved.
const OWN = ''

export default function AiStudio({ product, onApproved }) {
  const fileRef = useRef(null)
  const status = useAsync(() => getAiStatus().catch((e) => ({ configured: false, error: e.message })), [])
  const presets = useAsync(() => listStylePresets().catch(() => []), [])
  const [photo, setPhoto] = useState('') // compressed data URL of the real bottle
  const [mode, setMode] = useState('ai_scene')
  const [presetId, setPresetId] = useState('studio-cream') // OWN = write my own prompt
  const [customPrompt, setCustomPrompt] = useState('')
  const [count, setCount] = useState(2)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null) // { jobId, demo, variants: [{ path, url }] }
  const [checked, setChecked] = useState(false)
  const [done, setDone] = useState('')
  const [usage, setUsage] = useState(null)

  const info = usage ?? status.data
  const left = info?.monthlyCap != null ? Math.max(0, info.monthlyCap - (info.usedThisMonth ?? 0)) : null

  const pick = async (file) => {
    if (!file) return
    setError('')
    try {
      setPhoto(await fileToDataUrl(file, 1600, 0.85))
      setResult(null)
      setDone('')
    } catch (e) {
      setError(e.message)
    }
  }

  const generate = async () => {
    setBusy(true)
    setError('')
    setDone('')
    setChecked(false)
    try {
      const sourcePath = await uploadSourcePhoto(product.id, photo)
      const res = await generateImages({ productId: product.id, mode, presetId, customPrompt: customPrompt.trim(), sourcePath, count })
      const paths = res.outputs.map((o) => o.path)
      const urls = await getDraftUrls(paths)
      setResult({ jobId: res.jobId, demo: Boolean(res.demo), variants: paths.map((p, i) => ({ key: `${p}-${i}`, path: p, url: urls[p] })) })
      setUsage({ ...status.data, usedThisMonth: res.usedThisMonth, monthlyCap: res.monthlyCap })
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const approve = async (variant) => {
    setBusy(true)
    setError('')
    try {
      const out = await approveDraft({ productId: product.id, path: variant.path, jobId: result.jobId, alt: `${product.name} perfume bottle` })
      onApproved(out.url, out.saved)
      setDone(out.saved ? 'Done — this is now the main photo on the store.' : 'Photo selected. Press “Save changes” to keep it (demo mode).')
      setResult(null)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const currentMode = AI_MODES.find((m) => m.id === mode)
  const ready = status.data?.configured
  const ownPromptOnly = mode === 'ai_scene' && presetId === OWN
  const promptOk = !ownPromptOnly || customPrompt.trim().length >= 5
  const canGenerate = ready && photo && promptOk && !busy && (left == null || left >= count)

  return (
    <div className="a-card form a-ai">
      <h2>AI photo studio</h2>
      <p className="muted small">Upload a quick phone photo of the real bottle. AI places it in our house style; it never redraws the bottle.</p>

      {status.loading && <p className="muted small">Checking the AI service…</p>}
      {!status.loading && !ready && (
        <p className="form__notice" role="status">
          {status.data?.error ? `AI is unavailable: ${status.data.error}` : 'AI images are not connected yet. Ask your developer to add the provider key on the server.'}
        </p>
      )}
      {ready && status.data.demo && <p className="form__notice" role="status">Demo mode: no real AI runs here. The photo is returned unchanged.</p>}

      {ready && (
        <>
          <div className="a-ai__photo">
            {photo ? <img src={photo} alt="Your bottle photo" /> : <span className="muted small">No photo yet</span>}
            <input ref={fileRef} type="file" accept="image/*" hidden aria-label="Bottle photo" onChange={(e) => { pick(e.target.files[0]); e.target.value = '' }} />
            <button type="button" className="btn btn--outline btn--small" onClick={() => fileRef.current.click()}><Icon name="upload" size={14} /> {photo ? 'Change photo' : 'Upload bottle photo'}</button>
          </div>

          <fieldset className="a-ai__modes">
            <legend>Style</legend>
            {AI_MODES.map((m) => (
              <label key={m.id} className={`a-ai__mode ${mode === m.id ? 'is-on' : ''}`}>
                <input type="radio" name="ai-mode" value={m.id} checked={mode === m.id} onChange={() => setMode(m.id)} />
                <span><strong>{m.label}</strong></span>
              </label>
            ))}
            <p className="muted small">{currentMode.hint}</p>
          </fieldset>

          {mode === 'ai_scene' && (
            <label className="field"><span>Look</span>
              <select value={presetId} onChange={(e) => setPresetId(e.target.value)}>
                {(presets.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                <option value={OWN}>Write my own prompt…</option>
              </select>
            </label>
          )}
          <label className="field">
            <span>{ownPromptOnly ? 'Your prompt *' : 'Extra instructions (optional)'}</span>
            <textarea
              rows="3"
              maxLength={400}
              value={customPrompt}
              onChange={(e) => setCustomPrompt(e.target.value)}
              placeholder={ownPromptOnly ? 'e.g. on a dark velvet cushion with soft candle light' : 'e.g. warmer light, add a few rose petals'}
            />
            <small className="muted">{customPrompt.length}/400. The bottle itself is always kept exactly as in your photo.</small>
          </label>
          <label className="field"><span>How many options</span>
            <select value={count} onChange={(e) => setCount(Number(e.target.value))}>
              {[1, 2, 3].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>

          {left != null && !status.data.demo && <p className="muted small">{left} of {info.monthlyCap} images left this month.</p>}
          {error && <p className="form__error" role="alert">{error}</p>}
          <button type="button" className="btn" disabled={!canGenerate} onClick={generate}>{busy && !result ? 'Generating… this can take a minute' : 'Generate'}</button>
          {!photo && <p className="muted small">Upload a photo to start.</p>}
        </>
      )}

      {done && <p className="form__notice" role="status">{done}</p>}

      {result && (
        <div className="a-ai__results">
          <h3>Compare, then choose</h3>
          <div className="a-ai__grid">
            <figure><img src={photo} alt="Original photo" /><figcaption>Your photo</figcaption></figure>
            {result.variants.map((v, i) => (
              <figure key={v.key}>
                <img src={v.url} alt={`AI option ${i + 1}`} />
                <figcaption>
                  Option {i + 1}
                  <button type="button" className="btn btn--small" disabled={!checked || busy} onClick={() => approve(v)}>Use as main photo</button>
                </figcaption>
              </figure>
            ))}
          </div>
          <label className="a-ai__check">
            <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
            <span>I checked that the bottle shape, cap and colour, and the label text match the real product.</span>
          </label>
          <button type="button" className="link-btn small" onClick={() => setResult(null)}>Discard these options</button>
        </div>
      )}
    </div>
  )
}
