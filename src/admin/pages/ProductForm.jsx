import { useRef, useState } from 'react'
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom'
import Icon from '../../components/ui/Icon'
import { fileToDataUrl } from '../../lib/image'
import { useAsync } from '../../lib/useAsync'
import { useDocumentTitle } from '../../lib/useDocumentTitle'
import { adminGetProduct, getScentFamilies, saveProduct } from '../../services/productService'
import { asset } from '../../lib/asset'
import { PageHead, Skeleton } from '../ui'
import AiStudio from '../AiStudio'

const blank = { name: '', category: 'women', scent: 'floral', price: '', size: '100ml', stock: 20, badge: '', image: '', imageChanged: false, description: '', notes: ['', '', ''], isActive: true }

export default function ProductForm() {
  const { id } = useParams()
  const editing = Boolean(id)
  useDocumentTitle(editing ? 'Edit product · Admin' : 'New product · Admin')
  const { data: existing, loading } = useAsync(() => (editing ? adminGetProduct(id) : Promise.resolve(null)), [id])
  const scents = useAsync(() => getScentFamilies(), [])

  if (editing && loading) return <><PageHead title="Edit product" /><Skeleton rows={8} /></>
  if (editing && !existing) {
    return <><PageHead title="Product not found" back={{ to: '/admin/products', label: 'Products' }} /><Link to="/admin/products" className="btn btn--small">Back to products</Link></>
  }
  // key remounts the form once the product has loaded so state initialises from it
  return <Editor key={id ?? 'new'} initial={existing} scents={scents.data ?? []} />
}

function Editor({ initial, scents }) {
  const navigate = useNavigate()
  const { showToast } = useOutletContext()
  const fileRef = useRef(null)
  const [form, setForm] = useState(() => (initial ? { ...blank, ...initial, badge: initial.badge ?? '', notes: [...initial.notes, '', '', ''].slice(0, 3) } : blank))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [drag, setDrag] = useState(false)

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))
  // Any new picture (upload, paste or removal) is flagged so the save step replaces the image.
  const setImage = (v) => setForm((f) => ({ ...f, image: v, imageChanged: true }))
  const onChange = (e) => set(e.target.name, e.target.value)
  const setNote = (i, v) => set('notes', form.notes.map((n, idx) => (idx === i ? v : n)))

  const pickFile = async (file) => {
    if (!file) return
    setError('')
    try {
      setImage(await fileToDataUrl(file))
    } catch (err) {
      setError(err.message)
    }
  }

  const onSubmit = async (e) => {
    e.preventDefault()
    if (!form.image) return setError('Please upload a product image.')
    setBusy(true)
    setError('')
    try {
      await saveProduct({ ...form, badge: form.badge || null })
      showToast(initial ? 'Product updated' : 'Product added to the store')
      navigate('/admin/products')
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <>
      <PageHead title={initial ? `Edit ${initial.name}` : 'Add product'} sub={initial ? 'Changes appear on the storefront immediately.' : 'New products go live on the storefront as soon as you save.'} back={{ to: '/admin/products', label: 'Products' }}>
        {initial && <Link to={`/product/${initial.slug}`} target="_blank" className="btn btn--outline btn--small"><Icon name="external" size={14} /> View on site</Link>}
      </PageHead>

      <form className="a-formgrid" onSubmit={onSubmit}>
        <div className="a-card form">
          <h2>Details</h2>
          <label className="field"><span>Product name *</span><input name="name" required value={form.name} onChange={onChange} placeholder="e.g. Midnight Oud" /></label>
          <div className="form__row">
            <label className="field"><span>Category</span>
              <select name="category" value={form.category} onChange={onChange}><option value="women">Women</option><option value="men">Men</option><option value="unisex">Unisex</option></select>
            </label>
            <label className="field"><span>Scent family</span>
              <select name="scent" value={form.scent} onChange={onChange}>{scents.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
            </label>
          </div>
          <div className="form__row">
            <label className="field"><span>Price (PKR) *</span><input name="price" type="number" min="0" step="0.01" required value={form.price} onChange={onChange} /></label>
            <label className="field"><span>Size</span><input name="size" value={form.size} onChange={onChange} placeholder="100ml" /></label>
          </div>
          <div className="form__row">
            <label className="field"><span>Stock</span><input name="stock" type="number" min="0" step="1" value={form.stock} onChange={onChange} /></label>
            <label className="field"><span>Badge</span>
              <select name="badge" value={form.badge} onChange={onChange}><option value="">None</option><option>Bestseller</option><option>New</option><option>Limited</option></select>
            </label>
          </div>
          <label className="field"><span>Description *</span><textarea name="description" rows="4" required value={form.description} onChange={onChange} /></label>
          <fieldset className="a-notes">
            <legend>Fragrance notes</legend>
            {['Top', 'Heart', 'Base'].map((l, i) => (
              <label key={l} className="field"><span>{l}</span><input value={form.notes[i]} onChange={(e) => setNote(i, e.target.value)} placeholder={['Bergamot', 'Rose', 'Amber'][i]} /></label>
            ))}
          </fieldset>
        </div>

        <div className="a-stack">
          <div className="a-card form">
            <h2>Image</h2>
            <div
              className={`a-drop ${drag ? 'is-drag' : ''} ${form.image ? 'has-image' : ''}`}
              onDragOver={(e) => { e.preventDefault(); setDrag(true) }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => { e.preventDefault(); setDrag(false); pickFile(e.dataTransfer.files[0]) }}
            >
              {form.image ? <img src={asset(form.image)} alt="Product preview" /> : <div className="a-drop__hint"><Icon name="upload" size={30} strokeWidth={1.2} /><strong>Drop an image here</strong><span>or choose a file below</span></div>}
            </div>
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { pickFile(e.target.files[0]); e.target.value = '' }} />
            <div className="a-drop__btns">
              <button type="button" className="btn btn--outline btn--small" onClick={() => fileRef.current.click()}><Icon name="upload" size={14} /> {form.image ? 'Replace image' : 'Upload image'}</button>
              {form.image && <button type="button" className="link-btn small" onClick={() => setImage('')}>Remove</button>}
            </div>
            <label className="field"><span>…or paste an image URL</span><input value={form.image.startsWith('data:') ? '' : form.image} onChange={(e) => setImage(e.target.value)} placeholder="/images/products/… or https://" /></label>
            <p className="muted small">Portrait images (3:4) look best. Uploads are compressed automatically.</p>
          </div>

          {initial && (
            <AiStudio product={initial} onApproved={(url, saved) => setForm((f) => ({ ...f, image: url, imageChanged: !saved }))} />
          )}

          <div className="a-card form">
            <h2>Visibility</h2>
            <button type="button" className={`a-switch ${form.isActive ? 'is-on' : ''}`} role="switch" aria-checked={form.isActive} onClick={() => set('isActive', !form.isActive)}>
              <i /><span>{form.isActive ? 'Live on the store' : 'Hidden from the store'}</span>
            </button>
            {error && <p className="form__error" role="alert">{error}</p>}
            <button className="btn" type="submit" disabled={busy}>{busy ? 'Saving…' : initial ? 'Save changes' : 'Add product'}</button>
            <Link to="/admin/products" className="btn btn--outline">Cancel</Link>
          </div>
        </div>
      </form>
    </>
  )
}
