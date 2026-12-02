import { useState } from 'react'
import { Link } from 'react-router-dom'
import SmartImage from '../components/ui/SmartImage'
import ProductGrid from '../components/ui/ProductGrid'
import HeroSlider from '../components/ui/HeroSlider'
import Reveal from '../components/ui/Reveal'
import Icon from '../components/ui/Icon'
import Stars from '../components/ui/Stars'
import { useAsync, formatPrice } from '../lib/useAsync'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { features } from '../lib/features'
import { getFeaturedProducts, getNewArrivals, getScentFamilies } from '../services/productService'
import { FREE_SHIPPING_AT } from '../lib/shop'
import { STORE } from '../lib/store'

const perks = [
  { icon: 'truck', title: 'Free shipping', text: `On all orders over ${formatPrice(FREE_SHIPPING_AT)}` },
  { icon: 'shield', title: '100% authentic', text: 'Genuine, long-lasting formulas' },
  { icon: 'gift', title: 'Gift ready', text: 'Complimentary luxury wrapping' },
  { icon: 'refresh', title: 'Easy returns', text: `${STORE.returnWindowDays}-day hassle-free returns` },
]

const posters = [
  { image: '/images/lifestyle/poster-1.jpg', eyebrow: 'For her', title: 'The Floral Edit', text: 'Roses, peonies and white musk.', to: '/scents?family=floral', position: '50% 30%' },
  { image: '/images/lifestyle/poster-2.jpg', eyebrow: 'The evening', title: 'The Golden Hour', text: 'Warm amber, vanilla and spice.', to: '/scents?family=oriental', position: '50% 25%' },
]

const reviews = [
  { name: 'Amelia R.', product: 'Rose Reverie', text: 'Absolutely stunning. It lasts all day and I get compliments everywhere I go. The bottle is gorgeous too.' },
  { name: 'Sara K.', product: 'Velvet Musk', text: 'Soft, warm and so elegant. It feels like a second skin — my new signature scent without a doubt.' },
  { name: 'Hassan A.', product: 'Royal Oud', text: 'Rich and deep without being overpowering. Packaging felt truly premium and shipping was fast.' },
]

export default function Home() {
  useDocumentTitle('')
  const [tab, setTab] = useState('best')
  const best = useAsync(() => getFeaturedProducts(4), [])
  const fresh = useAsync(() => getNewArrivals(4), [])
  const scents = useAsync(() => getScentFamilies(), [])
  const [email, setEmail] = useState('')
  const [subscribed, setSubscribed] = useState(false)
  const list = tab === 'best' ? best : fresh

  return (
    <>
      <HeroSlider />

      <section className="perks">
        <div className="container perks__grid">
          {perks.map((p, i) => (
            <Reveal key={p.title} delay={i * 80} className="perk">
              <Icon name={p.icon} size={26} strokeWidth={1.25} />
              <div><h3>{p.title}</h3><p>{p.text}</p></div>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="section container">
        <Reveal className="section__head">
          <p className="eyebrow">Our collection</p>
          <h2>Loved by fragrance lovers</h2>
          <div className="tabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === 'best'} className={tab === 'best' ? 'is-active' : ''} onClick={() => setTab('best')}>Bestsellers</button>
            <button type="button" role="tab" aria-selected={tab === 'new'} className={tab === 'new' ? 'is-active' : ''} onClick={() => setTab('new')}>New arrivals</button>
          </div>
        </Reveal>
        <ProductGrid key={tab} products={list.data} loading={list.loading} />
        <div className="center section__cta"><Link to="/shop" className="btn btn--outline">View all perfumes</Link></div>
      </section>

      <section className="section section--cream">
        <div className="container">
          <Reveal className="section__head">
            <p className="eyebrow">Find your mood</p>
            <h2>Shop by scent</h2>
          </Reveal>
          <div className="scent-row">
            {scents.data?.map((s, i) => (
              <Reveal key={s.id} delay={i * 90} className="scent-row__item">
                <Link to={`/scents?family=${s.id}`} className="scent-arch">
                  <div className="scent-arch__img"><SmartImage src={s.image} alt={s.name} ratio="3 / 4" /></div>
                  <h3>{s.name}</h3>
                  <p>{s.blurb}</p>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {features.custom && <section className="section container">
        <Reveal className="section__head">
          <p className="eyebrow">Made for you</p>
          <h2>Create your own perfume</h2>
          <p className="muted section__sub">Can&apos;t find your scent? Design it, or ask us to make the one you love.</p>
        </Reveal>
        <div className="create-grid">
          <Reveal className="create-card">
            <Link to="/custom?mode=blend" className="create-card__link">
              <SmartImage src="/images/about/story.jpg" alt="Blending a custom fragrance" fill position="50% 50%" />
              <div className="create-card__text">
                <Icon name="drop" size={26} strokeWidth={1.25} />
                <h3>Blend your own</h3>
                <p>Choose your notes, bottle and name. Crafted fresh, just for you.</p>
                <span className="poster__cta">Start blending <Icon name="arrow" size={16} /></span>
              </div>
            </Link>
          </Reveal>
          <Reveal className="create-card" delay={120}>
            <Link to="/custom?mode=request" className="create-card__link">
              <SmartImage src="/images/hero/hero-4.jpg" alt="Perfumer at work" fill position="72% 40%" />
              <div className="create-card__text">
                <Icon name="search" size={26} strokeWidth={1.25} />
                <h3>Request any perfume</h3>
                <p>Share the name or a link and we&apos;ll make it at our best price.</p>
                <span className="poster__cta">Request a quote <Icon name="arrow" size={16} /></span>
              </div>
            </Link>
          </Reveal>
        </div>
      </section>}

      <section className="section container">
        <div className="poster-grid">
          {posters.map((p, i) => (
            <Reveal key={p.title} delay={i * 120} className="poster">
              <Link to={p.to} className="poster__link">
                <SmartImage src={p.image} alt={p.title} fill position={p.position} />
                <div className="poster__text">
                  <p className="eyebrow eyebrow--light">{p.eyebrow}</p>
                  <h3>{p.title}</h3>
                  <p>{p.text}</p>
                  <span className="poster__cta">Discover <Icon name="arrow" size={16} /></span>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="feature">
        <div className="feature__media"><SmartImage src="/images/lifestyle/banner-lifestyle.jpg" alt="Two friends sharing a fragrance" fill position="72% 40%" /></div>
        <div className="container feature__content">
          <Reveal className="feature__card">
            <p className="eyebrow">The signature collection</p>
            <h2>A fragrance that feels like you</h2>
            <p>Layer, gift and share. Discover scents made to be worn every day and remembered for a lifetime.</p>
            <Link to="/shop" className="btn">Explore the collection</Link>
          </Reveal>
        </div>
      </section>

      <section className="section container split">
        <Reveal variant="left" className="split__media"><SmartImage src="/images/about/story.jpg" alt="Perfumer blending a fragrance" ratio="4 / 3" /></Reveal>
        <Reveal variant="right" delay={120}>
          <p className="eyebrow">Our heritage</p>
          <h2>A legacy bottled</h2>
          <p className="lead">Every Shahs Legacy fragrance is composed by master perfumers and blended in small batches, using rare ingredients sourced responsibly from around the world.</p>
          <ul className="ticks">
            <li><Icon name="check" size={16} /> Rare oud, amber and rose absolutes</li>
            <li><Icon name="check" size={16} /> Long-lasting, skin-friendly formulas</li>
            <li><Icon name="check" size={16} /> Cruelty-free and responsibly sourced</li>
          </ul>
          <Link to="/about" className="btn btn--outline">Our story</Link>
        </Reveal>
      </section>

      <section className="section section--cream">
        <div className="container">
          <Reveal className="section__head">
            <p className="eyebrow">Kind words</p>
            <h2>What our customers say</h2>
          </Reveal>
          <div className="grid grid--reviews">
            {reviews.map((r, i) => (
              <Reveal key={r.name} delay={i * 110} className="review">
                <Stars value={5} size={15} />
                <p className="review__text">“{r.text}”</p>
                <p className="review__by"><strong>{r.name}</strong> · {r.product}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="newsletter">
        <div className="container newsletter__inner">
          <Reveal>
            <p className="eyebrow eyebrow--light">Join the circle</p>
            <h2>Get 10% off your first order</h2>
            <p>Be first to hear about new launches, limited editions and private offers.</p>
            {subscribed ? (
              <p className="newsletter__done"><Icon name="check" size={18} /> Thank you — welcome to Shahs Legacy.</p>
            ) : (
              <form className="newsletter__form" onSubmit={(e) => { e.preventDefault(); setSubscribed(true) }}>
                <input type="email" required placeholder="Your email address" aria-label="Email address" value={email} onChange={(e) => setEmail(e.target.value)} />
                <button type="submit" className="btn btn--light">Subscribe</button>
              </form>
            )}
          </Reveal>
        </div>
      </section>
    </>
  )
}
