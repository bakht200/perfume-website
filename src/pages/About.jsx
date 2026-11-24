import SmartImage from '../components/ui/SmartImage'

export default function About() {
  return (
    <>
      <section className="banner">
        <SmartImage src="/images/about/banner.jpg" alt="About Shah Legacy" ratio="16 / 5" />
        <h1>Our story</h1>
      </section>
      <section className="container section split">
        <div>
          <p className="eyebrow">Since the beginning</p>
          <h2>Heritage in every drop</h2>
          <p>Shah Legacy was born from a love of traditional perfumery and a desire to bring rare, high-quality fragrances to a modern audience. Replace this copy with your real brand story.</p>
        </div>
        <SmartImage src="/images/about/story.jpg" alt="Our craft" ratio="4 / 3" />
      </section>
      <section className="container section grid grid--cards">
        <div className="card"><h3>Rare ingredients</h3><p className="muted">Sourced responsibly from around the world.</p></div>
        <div className="card"><h3>Small batches</h3><p className="muted">Blended with care for lasting quality.</p></div>
        <div className="card"><h3>Made to last</h3><p className="muted">Long-lasting, skin-friendly formulas.</p></div>
      </section>
    </>
  )
}
