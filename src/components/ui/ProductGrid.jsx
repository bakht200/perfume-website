import ProductCard from './ProductCard'

export default function ProductGrid({ products, loading, empty = 'No perfumes found.' }) {
  if (loading) return <p className="muted">Loading…</p>
  if (!products?.length) return <p className="muted">{empty}</p>
  return (
    <div className="grid grid--products">
      {products.map((p) => <ProductCard key={p.id} product={p} />)}
    </div>
  )
}
