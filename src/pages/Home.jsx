import { Link } from 'react-router-dom'
import SmartImage from '../components/ui/SmartImage'
import ProductGrid from '../components/ui/ProductGrid'
import { useAsync } from '../lib/useAsync'
import { getFeaturedProducts, getScentFamilies } from '../services/productService'

export default function Home() {
  const featured = useAsync(() => getFeaturedProducts(4), [])
  const scents = useAsync(() => getScentFamilies(), [])

  return (
    <>
      <section className="hero">
        <div className="container hero__inner">
          <div className="hero__text">
            <p className="eyebrow">The Art of Fragrance</p>
            <h1>Find your signature scent</h1>
            <p>Luxury perfumes crafted with rare ingredients and a legacy of tradition.</p>
            <Link to="/shop" className="btn">Shop now</Link>
          </div>
          <SmartImage src="/images/hero/hero.jpg" alt="Shah Legacy hero" ratio="4 / 5" className="hero__img" />
        </div>
      </section>

      <section className="section container">
        <h2 className="section__title">Bestsellers &amp; New</h2>
        <ProductGrid products={featured.data} loading={featured.loading} />
        <div className="center"><Link to="/shop" className="btn btn--outline">View all</Link></div>
      </section>

      <section className="section section--cream">
        <div className="container">
          <h2 className="section__title">Shop by scent</h2>
          <div className="grid grid--scents">
            {scents.data?.map((s) => (
              <Link key={s.id} to={`/scents?family=${s.id}`} className="scent-card">
                <SmartImage src={s.image} alt={s.name} ratio="1 / 1" />
                <h3>{s.name}</h3>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section container split">
        <SmartImage src="/images/lifestyle/lifestyle-1.jpg" alt="Lifestyle" ratio="4 / 3" />
        <div>
          <p className="eyebrow">Our Heritage</p>
          <h2>A legacy bottled</h2>
          <p>Every Shah Legacy fragrance is composed by master perfumers and blended in small batches.</p>
          <Link to="/about" className="btn btn--outline">Our story</Link>
        </div>
      </section>
    </>
  )
}
