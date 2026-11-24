import { useSearchParams } from 'react-router-dom'
import ProductGrid from '../components/ui/ProductGrid'
import PageHero from '../components/ui/PageHero'
import { useAsync } from '../lib/useAsync'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { cap } from '../lib/shop'
import { getProducts } from '../services/productService'

const categories = ['all', 'women', 'men', 'unisex']
const scentOptions = ['floral', 'woody', 'oriental', 'fresh', 'musk']

export default function Shop() {
  const [params, setParams] = useSearchParams()
  const category = params.get('category') ?? 'all'
  const scent = params.get('scent') ?? ''
  const sort = params.get('sort') ?? ''
  const { data, loading } = useAsync(() => getProducts({ category, scent: scent || undefined, sort }), [category, scent, sort])
  useDocumentTitle(category === 'all' ? 'Shop' : `${cap(category)}'s perfumes`)

  const set = (key, value) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }
  const reset = () => setParams({}, { replace: true })

  return (
    <>
      <PageHero
        title={category === 'all' ? 'All perfumes' : `Perfumes for ${category === 'unisex' ? 'everyone' : category}`}
        subtitle="Discover rare, long-lasting fragrances crafted in small batches."
        crumbs={[{ label: 'Shop' }]}
      />
      <div className="container section section--tight">
        <div className="toolbar">
          <div className="chips" role="group" aria-label="Category">
            {categories.map((c) => (
              <button key={c} type="button" className={`chip ${category === c ? 'is-active' : ''}`} onClick={() => set('category', c === 'all' ? '' : c)} aria-pressed={category === c}>
                {cap(c)}
              </button>
            ))}
          </div>
          <div className="toolbar__selects">
            <select value={scent} onChange={(e) => set('scent', e.target.value)} aria-label="Scent family">
              <option value="">All scents</option>
              {scentOptions.map((s) => <option key={s} value={s}>{cap(s)}</option>)}
            </select>
            <select value={sort} onChange={(e) => set('sort', e.target.value)} aria-label="Sort">
              <option value="">Featured</option>
              <option value="price-asc">Price: low to high</option>
              <option value="price-desc">Price: high to low</option>
              <option value="rating">Top rated</option>
            </select>
          </div>
        </div>
        <p className="results-count">{loading ? 'Loading…' : `${data?.length ?? 0} ${data?.length === 1 ? 'fragrance' : 'fragrances'}`}</p>
        <ProductGrid
          products={data}
          loading={loading}
          empty="No fragrances match these filters."
          action={<button type="button" className="btn btn--outline" onClick={reset}>Clear filters</button>}
        />
      </div>
    </>
  )
}
