import { useSearchParams } from 'react-router-dom'
import SmartImage from '../components/ui/SmartImage'
import ProductGrid from '../components/ui/ProductGrid'
import PageHero from '../components/ui/PageHero'
import Reveal from '../components/ui/Reveal'
import { useAsync } from '../lib/useAsync'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { cap } from '../lib/shop'
import { getProducts, getScentFamilies } from '../services/productService'

export default function Scents() {
  const [params, setParams] = useSearchParams()
  const family = params.get('family') ?? ''
  const families = useAsync(() => getScentFamilies(), [])
  const list = useAsync(() => getProducts({ scent: family || undefined }), [family])
  const active = families.data?.find((f) => f.id === family)
  useDocumentTitle(family ? `${cap(family)} fragrances` : 'Scent families')

  return (
    <>
      <PageHero title="Explore scents" subtitle="Five families, endless moods. Choose one to filter the collection." crumbs={[{ label: 'Scents' }]} />
      <div className="container section section--tight">
        <div className="scent-row scent-row--page">
          {families.data?.map((s, i) => (
            <Reveal key={s.id} delay={i * 80} className="scent-row__item">
              <button type="button" className={`scent-arch ${family === s.id ? 'is-active' : ''}`} onClick={() => setParams(family === s.id ? {} : { family: s.id }, { replace: true })} aria-pressed={family === s.id}>
                <div className="scent-arch__img"><SmartImage src={s.image} alt={s.name} ratio="3 / 4" /></div>
                <h3>{s.name}</h3>
                <p>{s.blurb}</p>
              </button>
            </Reveal>
          ))}
        </div>
        <div className="section__head section__head--left">
          <h2>{active ? `${active.name} fragrances` : 'All fragrances'}</h2>
          {active && <p className="muted">{active.blurb}</p>}
        </div>
        <ProductGrid key={family} products={list.data} loading={list.loading} />
      </div>
    </>
  )
}
