import { useSearchParams } from 'react-router-dom'
import ProductGrid from '../components/ui/ProductGrid'
import { useAsync } from '../lib/useAsync'
import { getProducts } from '../services/productService'

export default function Search() {
  const q = useSearchParams()[0].get('q') ?? ''
  const { data, loading } = useAsync(() => getProducts({ query: q }), [q])

  return (
    <div className="container page">
      <h1>Results for “{q}”</h1>
      <ProductGrid products={data} loading={loading} empty={`No perfumes match “${q}”.`} />
    </div>
  )
}
