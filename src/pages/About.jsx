import { Link } from 'react-router-dom'
import SmartImage from '../components/ui/SmartImage'
import Reveal from '../components/ui/Reveal'
import CountUp from '../components/ui/CountUp'
import Icon from '../components/ui/Icon'
import { useDocumentTitle } from '../lib/useDocumentTitle'

const values = [
  { icon: 'leaf', title: 'Rare ingredients', text: 'Sourced responsibly from growers around the world.' },
  { icon: 'drop', title: 'Small batches', text: 'Blended with care for lasting quality and character.' },
  { icon: 'sparkle', title: 'Made to last', text: 'Long-lasting, skin-friendly formulas you can trust.' },
]

export default function About() {
  useDocumentTitle('Our story')
  return (
    <>
      <section className="banner">
        <SmartImage src="/images/about/banner.jpg" alt="Woman holding perfume in a golden field at sunset" fill priority position="65% 40%" />
        <div className="banner__text">
          <p className="eyebrow eyebrow--light">Since the beginning</p>
          <h1>Our story</h1>
        </div>
      </section>

      <section className="container section split">
        <Reveal variant="right">
          <p className="eyebrow">Heritage in every drop</p>
          <h2>Born from a love of traditional perfumery</h2>
          <p className="lead">Shahs Legacy was born from a love of traditional perfumery and a desire to bring rare, high-quality fragrances to a modern audience.</p>
          <p>Every composition begins with a single memory — a garden at dusk, a smoky workshop, a mother&apos;s scarf. Our perfumers translate that feeling into scent, one careful blend at a time. Replace this copy with your real brand story.</p>
          <Link to="/shop" className="btn">Shop the collection</Link>
        </Reveal>
        <Reveal variant="left" delay={120}><SmartImage src="/images/about/story.jpg" alt="Perfumer blending fragrance oils" ratio="4 / 3" /></Reveal>
      </section>

      <section className="stats">
        <div className="container stats__grid">
          <Reveal><strong><CountUp to={15} suffix="+" /></strong><span>Years of craft</span></Reveal>
          <Reveal delay={90}><strong><CountUp to={40} suffix="+" /></strong><span>Signature scents</span></Reveal>
          <Reveal delay={180}><strong><CountUp to={25000} suffix="+" /></strong><span>Happy customers</span></Reveal>
          <Reveal delay={270}><strong><CountUp to={12} /></strong><span>Countries shipped</span></Reveal>
        </div>
      </section>

      <section className="container section">
        <Reveal className="section__head"><p className="eyebrow">What we believe</p><h2>Crafted with intention</h2></Reveal>
        <div className="grid grid--cards">
          {values.map((v, i) => (
            <Reveal key={v.title} delay={i * 110} className="card value">
              <Icon name={v.icon} size={30} strokeWidth={1.25} />
              <h3>{v.title}</h3>
              <p className="muted">{v.text}</p>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="container section pair">
        <Reveal variant="left"><SmartImage src="/images/lifestyle/poster-1.jpg" alt="Woman with perfume and roses" ratio="3 / 4" position="50% 30%" /></Reveal>
        <Reveal className="pair__quote" delay={120}>
          <p className="quote">“A fragrance is the most intense form of memory.”</p>
          <p className="eyebrow">The Shahs Legacy philosophy</p>
          <Link to="/scents" className="btn btn--outline">Explore scents</Link>
        </Reveal>
        <Reveal variant="right" delay={240}><SmartImage src="/images/lifestyle/poster-2.jpg" alt="Woman in black dress holding perfume" ratio="3 / 4" position="50% 25%" /></Reveal>
      </section>
    </>
  )
}
