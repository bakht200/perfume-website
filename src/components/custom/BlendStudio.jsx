import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import SmartImage from '../ui/SmartImage'
import Icon from '../ui/Icon'
import { useCart } from '../../context/CartContext'
import { formatPrice } from '../../lib/useAsync'
import { FREE_SHIPPING_AT } from '../../lib/shop'
import { quoteBlend } from '../../services/customService'

const steps = ['Scent', 'Notes', 'Bottle', 'Personalise']
const MAX_PER_LAYER = 2

export default function BlendStudio({ options }) {
  const { families, layers, sizes, strengths, bottles, extras } = options
  const { addItem } = useCart()
  const nameRef = useRef(null)

  const [step, setStep] = useState(0)
  const [reached, setReached] = useState(0)
  const [familyId, setFamilyId] = useState(families[0].id)
  const [notes, setNotes] = useState(families[0].defaults)
  const [sizeId, setSizeId] = useState('50ml')
  const [strengthId, setStrengthId] = useState('edp')
  const [bottleId, setBottleId] = useState('amber')
  const [name, setName] = useState('')
  const [engraving, setEngraving] = useState('')
  const [giftWrap, setGiftWrap] = useState(false)
  const [added, setAdded] = useState(false)

  const family = families.find((f) => f.id === familyId)
  const size = sizes.find((s) => s.id === sizeId)
  const strength = strengths.find((s) => s.id === strengthId)
  const bottle = bottles.find((b) => b.id === bottleId)
  const quote = useMemo(
    () => quoteBlend({ familyId, notes, sizeId, strengthId, bottleId, engraving, giftWrap }),
    [familyId, notes, sizeId, strengthId, bottleId, engraving, giftWrap],
  )

  const notesValid = Object.keys(layers).every((k) => notes[k]?.length >= 1)
  const nameValid = name.trim().length >= 2
  const valid = [true, notesValid, true, nameValid]

  const chooseFamily = (f) => {
    setFamilyId(f.id)
    setNotes(f.defaults)
    setAdded(false)
  }
  const toggleNote = (layer, noteName) => {
    setAdded(false)
    setNotes((prev) => {
      const cur = prev[layer] ?? []
      if (cur.includes(noteName)) return cur.length > 1 ? { ...prev, [layer]: cur.filter((n) => n !== noteName) } : prev
      if (cur.length >= MAX_PER_LAYER) return { ...prev, [layer]: [...cur.slice(1), noteName] }
      return { ...prev, [layer]: [...cur, noteName] }
    })
  }
  const goTo = (n) => {
    setStep(n)
    setReached((r) => Math.max(r, n))
  }
  const addToBag = () => {
    if (!nameValid) {
      goTo(3)
      setTimeout(() => nameRef.current?.focus(), 50)
      return
    }
    const all = Object.values(notes).flat().join(', ')
    addItem(
      {
        id: `custom-${Date.now()}`,
        slug: 'custom',
        name: name.trim(),
        price: quote.total,
        size: `${size.label} ${strength.name}`,
        image: bottle.image,
        href: '/custom?mode=blend',
        tag: 'Custom blend',
        details: `${family.name} · ${all}${engraving.trim() ? ` · Engraved “${engraving.trim()}”` : ''}${giftWrap ? ' · Gift wrapped' : ''}`,
      },
      1,
    )
    setAdded(true)
  }
  const primary = () => {
    if (step < 3) {
      if (valid[step]) goTo(step + 1)
    } else addToBag()
  }
  const primaryLabel = step < 3 ? `Continue to ${steps[step + 1].toLowerCase()}` : 'Add to bag'

  return (
    <div className="studio">
      <div className="studio__main">
        <ol className="stepper" aria-label="Blend steps">
          {steps.map((label, i) => (
            <li key={label} className={`${i === step ? 'is-current' : ''} ${i < step ? 'is-done' : ''}`}>
              <button type="button" disabled={i > reached} onClick={() => setStep(i)} aria-current={i === step ? 'step' : undefined}>
                <span className="stepper__dot">{i < step ? <Icon name="check" size={13} strokeWidth={2.2} /> : i + 1}</span>
                <span className="stepper__label">{label}</span>
              </button>
            </li>
          ))}
        </ol>

        <div key={step} className="studio__panel">
          {step === 0 && (
            <>
              <h2>Choose your scent family</h2>
              <p className="muted">This sets the character of your perfume. You can fine-tune every note next.</p>
              <div className="option-grid option-grid--families">
                {families.map((f) => (
                  <button key={f.id} type="button" className={`family-card ${f.id === familyId ? 'is-selected' : ''}`} onClick={() => chooseFamily(f)} aria-pressed={f.id === familyId}>
                    <SmartImage src={f.image} alt="" ratio="1 / 1" />
                    <strong>{f.name}</strong>
                    <span>{f.blurb}</span>
                    <i className="family-card__tick"><Icon name="check" size={14} strokeWidth={2.4} /></i>
                  </button>
                ))}
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <h2>Compose your notes</h2>
              <p className="muted">Pick up to {MAX_PER_LAYER} notes in each layer. Premium notes add a small surcharge.</p>
              {Object.entries(layers).map(([key, layer]) => (
                <div key={key} className="note-layer">
                  <div className="note-layer__head"><h3>{layer.label}</h3><span>{layer.hint}</span></div>
                  <div className="chips">
                    {layer.notes.map((n) => {
                      const on = notes[key]?.includes(n.name)
                      return (
                        <button key={n.name} type="button" className={`chip ${on ? 'is-active' : ''}`} onClick={() => toggleNote(key, n.name)} aria-pressed={on}>
                          {n.name}{n.premium && <em>+{formatPrice(extras.premiumNote).replace('.00', '')}</em>}
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
            </>
          )}

          {step === 2 && (
            <>
              <h2>Size, strength &amp; bottle</h2>
              <div className="option-block">
                <h3>Size</h3>
                <div className="option-grid option-grid--3">
                  {sizes.map((s) => (
                    <button key={s.id} type="button" className={`option-card ${s.id === sizeId ? 'is-selected' : ''}`} onClick={() => setSizeId(s.id)} aria-pressed={s.id === sizeId}>
                      <strong>{s.label}</strong><span>{s.desc}</span><em>from {formatPrice(s.price)}</em>
                    </button>
                  ))}
                </div>
              </div>
              <div className="option-block">
                <h3>Strength</h3>
                <div className="option-grid option-grid--3">
                  {strengths.map((s) => (
                    <button key={s.id} type="button" className={`option-card ${s.id === strengthId ? 'is-selected' : ''}`} onClick={() => setStrengthId(s.id)} aria-pressed={s.id === strengthId}>
                      <strong>{s.name}</strong><span>{s.desc}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="option-block">
                <h3>Bottle</h3>
                <div className="option-grid option-grid--4">
                  {bottles.map((b) => (
                    <button key={b.id} type="button" className={`bottle-card ${b.id === bottleId ? 'is-selected' : ''}`} onClick={() => setBottleId(b.id)} aria-pressed={b.id === bottleId}>
                      <SmartImage src={b.image} alt="" ratio="3 / 4" />
                      <strong>{b.name}</strong>
                      <span>{b.price ? `+${formatPrice(b.price)}` : 'Included'}</span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <h2>Make it yours</h2>
              <p className="muted">Name your creation — it will be printed on the label.</p>
              <div className="form">
                <label className="field">
                  <span>Perfume name *</span>
                  <input ref={nameRef} value={name} maxLength={24} placeholder="e.g. Layla’s Garden" onChange={(e) => { setName(e.target.value); setAdded(false) }} aria-invalid={!nameValid && name.length > 0} />
                  <small className="field__hint">{name.length}/24</small>
                </label>
                <label className="field">
                  <span>Bottle engraving <em>(optional, +{formatPrice(extras.engraving).replace('.00', '')})</em></span>
                  <input value={engraving} maxLength={16} placeholder="Initials or a short message" onChange={(e) => { setEngraving(e.target.value); setAdded(false) }} />
                  <small className="field__hint">{engraving.length}/16</small>
                </label>
                <label className={`radio ${giftWrap ? 'is-active' : ''}`}>
                  <input type="checkbox" checked={giftWrap} onChange={(e) => { setGiftWrap(e.target.checked); setAdded(false) }} />
                  <span>Luxury gift wrapping <em className="muted small">(+{formatPrice(extras.giftWrap).replace('.00', '')})</em></span>
                </label>
              </div>
            </>
          )}

          <div className="studio__nav">
            {step > 0 ? <button type="button" className="btn btn--outline" onClick={() => setStep(step - 1)}><Icon name="arrow-left" size={16} /> Back</button> : <span />}
            <button type="button" className="btn" onClick={primary} disabled={!valid[step] && step < 3}>
              {primaryLabel} <Icon name={step < 3 ? 'arrow' : 'bag'} size={16} />
            </button>
          </div>
        </div>
      </div>

      <aside className="studio__summary" aria-label="Your blend">
        <div className="studio__preview">
          <SmartImage key={bottle.id} src={bottle.image} alt={`${bottle.name} bottle`} ratio="5 / 6" />
          <div className="studio__label">
            <span>Shahs Legacy</span>
            <strong>{name.trim() || 'Your perfume name'}</strong>
            <small>{family.name} · {strength.name}</small>
          </div>
        </div>
        <div className="studio__details">
          <h3>Your blend</h3>
          <dl className="blend-list">
            <div><dt>Family</dt><dd>{family.name}</dd></div>
            <div><dt>Top</dt><dd>{notes.top.join(', ')}</dd></div>
            <div><dt>Heart</dt><dd>{notes.heart.join(', ')}</dd></div>
            <div><dt>Base</dt><dd>{notes.base.join(', ')}</dd></div>
            <div><dt>Bottle</dt><dd>{size.label} · {bottle.name}</dd></div>
          </dl>
          <ul className="price-quote">
            {quote.lines.map((l) => <li key={l.label}><span>{l.label}</span><span>{formatPrice(l.amount)}</span></li>)}
            <li className="price-quote__total"><span>Total</span><span key={quote.total} className="price-quote__amount">{formatPrice(quote.total)}</span></li>
          </ul>
          <button type="button" className="btn btn--block" onClick={addToBag}><Icon name="bag" size={16} /> Add to bag</button>
          {added && (
            <p className="studio__added" role="status"><Icon name="check" size={16} /> Added to your bag. <Link to="/bag">View bag</Link></p>
          )}
          <p className="small muted studio__note">Blended to order in 3–5 days · Free shipping over {formatPrice(FREE_SHIPPING_AT)}</p>
        </div>
      </aside>

      <div className="sticky-buy studio__bar">
        <div><strong>{formatPrice(quote.total)}</strong><span>{name.trim() || 'Your custom blend'}</span></div>
        <button type="button" className="btn" onClick={primary} disabled={!valid[step] && step < 3}>{step < 3 ? 'Continue' : 'Add to bag'}</button>
      </div>
    </div>
  )
}
