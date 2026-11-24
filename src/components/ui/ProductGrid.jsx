import ProductCard from './ProductCard'
import Reveal from './Reveal'

function Skeleton() {
  return (
    <div className="pc pc--skeleton" aria-hidden="true">
      <div className="skeleton" style={{ aspectRatio: '3 / 4' }} />
      <div className="skeleton skeleton--line" style={{ width: '60%' }} />
      <div className="skeleton skeleton--line" style={{ width: '40%' }} />
    </div>
  )
}

export default function ProductGrid({ products, loading, empty = 'No perfumes found.', cols = 4, action }) {
  if (loading) {
    return <div className={`grid grid--products grid--cols-${cols}`}>{Array.from({ length: cols }, (_, i) => <Skeleton key={i} />)}</div>
  }
  if (!products?.length) {
    return (
      <div className="empty">
        <p>{empty}</p>
        {action}
      </div>
    )
  }
  return (
    <div className={`grid grid--products grid--cols-${cols}`}>
      {products.map((p, i) => (
        <Reveal key={p.id} delay={(i % cols) * 90}><ProductCard product={p} /></Reveal>
      ))}
    </div>
  )
}
