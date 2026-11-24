import { useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import Icon from '../../components/ui/Icon'
import SmartImage from '../../components/ui/SmartImage'
import { formatPrice, useAsync } from '../../lib/useAsync'
import { useDocumentTitle } from '../../lib/useDocumentTitle'
import { adminGetProducts, deleteProduct, patchProduct } from '../../services/productService'
import { Empty, Filters, PageHead, Skeleton } from '../ui'

export default function Products() {
  useDocumentTitle('Products · Admin')
  const { showToast } = useOutletContext()
  const [v, setV] = useState(0)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const { data, loading } = useAsync(() => adminGetProducts(), [v])
  const reload = () => setV((n) => n + 1)

  const list = (data ?? []).filter((p) => {
    if (query && !`${p.name} ${p.category} ${p.scent}`.toLowerCase().includes(query.toLowerCase())) return false
    if (filter === 'live') return p.isActive !== false
    if (filter === 'hidden') return p.isActive === false
    if (filter === 'low') return p.stock <= 5
    return true
  })
  const count = (fn) => (data ?? []).filter(fn).length

  const toggle = async (p) => {
    await patchProduct(p.id, { isActive: p.isActive === false })
    showToast(p.isActive === false ? `${p.name} is now live` : `${p.name} hidden from the store`)
    reload()
  }
  const remove = async (p) => {
    if (!window.confirm(`Delete “${p.name}”? This can’t be undone.`)) return
    await deleteProduct(p.id)
    showToast(`${p.name} deleted`)
    reload()
  }

  return (
    <>
      <PageHead title="Products" sub="Everything customers can buy in your shop.">
        <Link to="/admin/products/new" className="btn btn--small"><Icon name="plus" size={14} /> Add product</Link>
      </PageHead>

      <div className="a-toolbar">
        <label className="a-search"><Icon name="search" size={16} /><input type="search" placeholder="Search products" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search products" /></label>
        <Filters value={filter} onChange={setFilter} items={[
          { id: 'all', label: 'All', count: data?.length },
          { id: 'live', label: 'Live', count: count((p) => p.isActive !== false) },
          { id: 'hidden', label: 'Hidden', count: count((p) => p.isActive === false) },
          { id: 'low', label: 'Low stock', count: count((p) => p.stock <= 5) },
        ]} />
      </div>

      {loading && !data ? <Skeleton rows={6} /> : !list.length ? (
        <div className="a-card"><Empty text={data?.length ? 'No products match your filters.' : 'No products yet.'}><Link to="/admin/products/new" className="btn btn--small">Add your first product</Link></Empty></div>
      ) : (
        <div className="a-card a-card--flush">
          <table className="a-table">
            <thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id}>
                  <td data-label="Product">
                    <Link to={`/admin/products/${p.id}`} className="a-prod">
                      <span className="a-prod__img"><SmartImage src={p.image} alt="" ratio="1 / 1" /></span>
                      <span><strong>{p.name}</strong><small>{p.size} · {p.scent}</small></span>
                    </Link>
                  </td>
                  <td data-label="Category" className="a-cap">{p.category}</td>
                  <td data-label="Price">{formatPrice(p.price)}</td>
                  <td data-label="Stock"><span className={p.stock === 0 ? 'a-danger' : p.stock <= 5 ? 'a-warn' : ''}>{p.stock === 0 ? 'Sold out' : p.stock}</span></td>
                  <td data-label="Status">
                    <button type="button" className={`a-switch ${p.isActive === false ? '' : 'is-on'}`} role="switch" aria-checked={p.isActive !== false} onClick={() => toggle(p)}>
                      <i /><span>{p.isActive === false ? 'Hidden' : 'Live'}</span>
                    </button>
                  </td>
                  <td className="a-actions">
                    <Link to={`/admin/products/${p.id}`} className="a-iconbtn" aria-label={`Edit ${p.name}`}><Icon name="edit" size={17} /></Link>
                    <button type="button" className="a-iconbtn a-iconbtn--danger" onClick={() => remove(p)} aria-label={`Delete ${p.name}`}><Icon name="trash" size={17} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
