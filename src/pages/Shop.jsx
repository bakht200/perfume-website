import { useSearchParams } from 'react-router-dom'
import ProductGrid from '../components/ui/ProductGrid'
import { useAsync } from '../lib/useAsync'
import { getProducts } from '../services/productService'

const categories = ['all', 'women', 'men', 'unisex']

export default function Shop() {
  const [params, setParams] = useSearchParams()
  const category = params.get('category') ?? 'all'
  const sort = params.get('sort') ?? ''
  const { data, loading } = useAsync(() => getProducts({ category, sort }), [category, sort])

  const set = (key, value) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next)
  }

  return (
    <div className="container page">
      <h1>Shop</h1>
      <div className="toolbar">
        <div className="chips">
          {categories.map((c) => (
            <button key={c} className={`chip ${category === c ? 'is-active' : ''}`} onClick={() => set('category', c === 'all' ? '' : c)}>
              {c[0].toUpperCase() + c.slice(1)}
            </button>
          ))}
        </div>
        <select value={sort} onChange={(e) => set('sort', e.target.value)} aria-label="Sort">
          <option value="">Featured</option>
          <option value="price-asc">Price: low to high</option>
          <option value="price-desc">Price: high to low</option>
          <option value="rating">Top rated</option>
        </select>
      </div>
      <ProductGrid products={data} loading={loading} />
    </div>
  )
}
