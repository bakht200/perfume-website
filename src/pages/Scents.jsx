import { useSearchParams } from 'react-router-dom'
import SmartImage from '../components/ui/SmartImage'
import ProductGrid from '../components/ui/ProductGrid'
import { useAsync } from '../lib/useAsync'
import { getProducts, getScentFamilies } from '../services/productService'

export default function Scents() {
  const [params, setParams] = useSearchParams()
  const family = params.get('family') ?? ''
  const families = useAsync(() => getScentFamilies(), [])
  const list = useAsync(() => getProducts({ scent: family || undefined }), [family])

  return (
    <div className="container page">
      <h1>Explore scents</h1>
      <div className="grid grid--scents">
        {families.data?.map((s) => (
          <button key={s.id} className={`scent-card ${family === s.id ? 'is-active' : ''}`} onClick={() => setParams(family === s.id ? {} : { family: s.id })}>
            <SmartImage src={s.image} alt={s.name} ratio="1 / 1" />
            <h3>{s.name}</h3>
            <p className="small muted">{s.blurb}</p>
          </button>
        ))}
      </div>
      <h2 className="section__title">{family ? `${family[0].toUpperCase() + family.slice(1)} fragrances` : 'All fragrances'}</h2>
      <ProductGrid products={list.data} loading={list.loading} />
    </div>
  )
}
