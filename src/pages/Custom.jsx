import { useSearchParams } from 'react-router-dom'
import PageHero from '../components/ui/PageHero'
import Reveal from '../components/ui/Reveal'
import Icon from '../components/ui/Icon'
import Accordion from '../components/ui/Accordion'
import SmartImage from '../components/ui/SmartImage'
import BlendStudio from '../components/custom/BlendStudio'
import RequestForm from '../components/custom/RequestForm'
import { useAsync } from '../lib/useAsync'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { getBlendOptions, getRequestOptions } from '../services/customService'

const modes = [
  { id: 'blend', icon: 'drop', title: 'Blend your own', text: 'Pick notes, bottle and name — we craft it fresh for you.' },
  { id: 'request', icon: 'search', title: 'Request any perfume', text: 'Not on our site? Send us the name or link and get our best price.' },
]

const how = {
  blend: [
    { icon: 'sparkle', title: 'Design', text: 'Choose a scent family, compose your notes and style your bottle.' },
    { icon: 'drop', title: 'We blend', text: 'Our perfumers blend your formula to order in small batches.' },
    { icon: 'truck', title: 'Delivered', text: 'Ready in 3–5 days, beautifully packed with your name on the label.' },
  ],
  request: [
    { icon: 'search', title: 'Tell us', text: 'Share the perfume name, brand and a link if you have one.' },
    { icon: 'mail', title: 'Get a quote', text: 'We source or recreate it and email you our best price in 24–48 hrs.' },
    { icon: 'check', title: 'Approve & receive', text: 'Happy with the price? Confirm and we make it for you.' },
  ],
}

const faqs = [
  { title: 'How long does a custom order take?', content: <p>Blends are made to order in 3–5 working days. Requested perfumes are quoted within 24–48 hours; production time is shared in your quote.</p> },
  { title: 'Is there any obligation when I request a perfume?', content: <p>None. Sending a request is free — you only pay after you approve our quote.</p> },
  { title: 'Can I return a custom blend?', content: <p>Because each blend is made just for you, custom perfumes can&apos;t be returned unless they arrive damaged or incorrect.</p> },
]

export default function Custom() {
  const [params, setParams] = useSearchParams()
  const mode = params.get('mode') === 'request' ? 'request' : 'blend'
  const blend = useAsync(() => getBlendOptions(), [])
  const request = useAsync(() => getRequestOptions(), [])
  useDocumentTitle(mode === 'blend' ? 'Blend your own perfume' : 'Request a perfume')

  return (
    <>
      <PageHero
        eyebrow="Made for you"
        title="Create your own perfume"
        subtitle="Design a signature blend from scratch — or tell us about any perfume you love and we'll make it for you at our best price."
        crumbs={[{ label: 'Create your own' }]}
      />

      <div className="container section section--tight">
        <div className="mode-switch" role="tablist" aria-label="Choose how to create">
          {modes.map((m) => (
            <button key={m.id} type="button" role="tab" aria-selected={mode === m.id} className={`mode-card ${mode === m.id ? 'is-active' : ''}`} onClick={() => setParams({ mode: m.id }, { replace: true })}>
              <Icon name={m.icon} size={26} strokeWidth={1.25} />
              <span><strong>{m.title}</strong><small>{m.text}</small></span>
            </button>
          ))}
        </div>

        <div key={mode} className="custom-panel">
          {mode === 'blend' ? (
            blend.loading ? <div className="skeleton" style={{ height: 520 }} /> : <BlendStudio options={blend.data} />
          ) : (
            <div className="request-layout">
              <div className="request-layout__form">
                {request.loading ? <div className="skeleton" style={{ height: 520 }} /> : <RequestForm options={request.data} />}
              </div>
              <aside className="request-layout__aside">
                <SmartImage src="/images/hero/hero-4.jpg" alt="Perfumer adding a drop of fragrance" ratio="4 / 5" position="72% 40%" />
                <div className="request-layout__quote">
                  <p className="quote">“If it exists, we&apos;ll find it — or make it.”</p>
                  <p className="eyebrow">Shahs Legacy perfumers</p>
                </div>
              </aside>
            </div>
          )}
        </div>
      </div>

      <section className="section section--cream">
        <div className="container">
          <Reveal className="section__head"><p className="eyebrow">How it works</p><h2>{mode === 'blend' ? 'From idea to bottle' : 'From request to your door'}</h2></Reveal>
          <div className="how">
            {how[mode].map((h, i) => (
              <Reveal key={`${mode}-${h.title}`} delay={i * 110} className="how__step">
                <span className="how__num">{i + 1}</span>
                <Icon name={h.icon} size={28} strokeWidth={1.25} />
                <h3>{h.title}</h3>
                <p className="muted">{h.text}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="container section faq">
        <Reveal className="section__head"><p className="eyebrow">Good to know</p><h2>Frequently asked</h2></Reveal>
        <Accordion items={faqs} />
      </section>
    </>
  )
}
