import { Link, useSearchParams } from 'react-router-dom'
import ProductGrid from '../components/ui/ProductGrid'
import PageHero from '../components/ui/PageHero'
import { useAsync } from '../lib/useAsync'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { getProducts } from '../services/productService'

export default function Search() {
  const q = useSearchParams()[0].get('q') ?? ''
  const { data, loading } = useAsync(() => getProducts({ query: q }), [q])
  useDocumentTitle(`Search: ${q}`)

  return (
    <>
      <PageHero title={`Results for “${q}”`} subtitle={loading ? 'Searching…' : `${data?.length ?? 0} ${data?.length === 1 ? 'result' : 'results'} found`} crumbs={[{ label: 'Search' }]} />
      <div className="container section section--tight">
        <ProductGrid
          products={data}
          loading={loading}
          empty={`No perfumes match “${q}”.`}
          action={<Link to="/shop" className="btn btn--outline">Browse all perfumes</Link>}
        />
      </div>
    </>
  )
}
