import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../ui/Icon'
import { createPerfumeRequest } from '../../services/customService'

const empty = { perfumeName: '', brand: '', website: '', size: 'Any size', quantity: 1, budget: 'Give me your best price', name: '', email: '', phone: '', notes: '' }

export default function RequestForm({ options }) {
  const [form, setForm] = useState(empty)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(null)
  const doneRef = useRef(null)
  useEffect(() => {
    if (done) doneRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [done])
  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const onSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const record = await createPerfumeRequest({ ...form, quantity: Number(form.quantity) || 1 })
      setDone(record)
    } catch {
      setError('Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    return (
      <div className="request-done" ref={doneRef}>
        <svg className="confirm__check" viewBox="0 0 52 52" aria-hidden="true"><rect x="2" y="2" width="48" height="48" rx="14" fill="none" /><path d="M14 27l8 8 16-17" fill="none" /></svg>
        <p className="eyebrow">Request received</p>
        <h2>Thank you, {done.name.split(' ')[0]}</h2>
        <p className="lead">We&apos;ve received your request for <strong>{done.perfumeName}</strong>{done.brand ? ` by ${done.brand}` : ''}. Our perfumers will review it and email you our best price within 24–48 hours.</p>
        <p className="request-done__id">Reference <strong>{done.id}</strong></p>
        <div className="request-done__actions">
          <button type="button" className="btn" onClick={() => { setDone(null); setForm(empty) }}>Request another perfume</button>
          <Link to="/account" className="btn btn--outline">View my requests</Link>
        </div>
      </div>
    )
  }

  return (
    <form className="form request-form" onSubmit={onSubmit}>
      <div className="request-form__section">
        <h3><span>1</span> The perfume you want</h3>
        <div className="form__row">
          <label className="field"><span>Perfume name *</span><input name="perfumeName" required value={form.perfumeName} onChange={onChange} placeholder="e.g. Oud Wood" /></label>
          <label className="field"><span>Brand / house</span><input name="brand" value={form.brand} onChange={onChange} placeholder="e.g. Tom Ford" /></label>
        </div>
        <label className="field"><span>Website / product link</span><input name="website" type="url" value={form.website} onChange={onChange} placeholder="https://" /></label>
        <div className="form__row form__row--3">
          <label className="field"><span>Size</span><select name="size" value={form.size} onChange={onChange}>{options.sizes.map((s) => <option key={s}>{s}</option>)}</select></label>
          <label className="field"><span>Quantity</span><input name="quantity" type="number" min="1" max="50" value={form.quantity} onChange={onChange} /></label>
          <label className="field"><span>Budget</span><select name="budget" value={form.budget} onChange={onChange}>{options.budgets.map((b) => <option key={b}>{b}</option>)}</select></label>
        </div>
        <label className="field"><span>Anything else we should know?</span><textarea name="notes" rows="4" value={form.notes} onChange={onChange} placeholder="Notes you love, occasion, strength, bottle preferences…" /></label>
      </div>

      <div className="request-form__section">
        <h3><span>2</span> How can we reach you?</h3>
        <div className="form__row">
          <label className="field"><span>Your name *</span><input name="name" required autoComplete="name" value={form.name} onChange={onChange} /></label>
          <label className="field"><span>Email *</span><input name="email" type="email" required autoComplete="email" value={form.email} onChange={onChange} /></label>
        </div>
        <label className="field"><span>Phone / WhatsApp</span><input name="phone" type="tel" autoComplete="tel" value={form.phone} onChange={onChange} /></label>
      </div>

      {error && <p className="form__error" role="alert">{error}</p>}
      <button className="btn btn--block" type="submit" disabled={busy}>{busy ? 'Sending…' : <>Request my quote <Icon name="arrow" size={16} /></>}</button>
      <p className="small muted center">No obligation — you only pay once you approve our quote.</p>
    </form>
  )
}
