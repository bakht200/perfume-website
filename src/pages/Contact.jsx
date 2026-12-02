import { Link } from 'react-router-dom'
import PageHero from '../components/ui/PageHero'
import SmartImage from '../components/ui/SmartImage'
import Reveal from '../components/ui/Reveal'
import Icon from '../components/ui/Icon'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { features } from '../lib/features'

const info = [
  { icon: 'mail', label: 'Email', value: 'hello@shahlegacy.com' },
  { icon: 'phone', label: 'Phone', value: '+00 000 0000000' },
  { icon: 'pin', label: 'Boutique', value: 'Your store address here' },
  { icon: 'clock', label: 'Hours', value: 'Mon – Sat, 10am – 8pm' },
]

// Contact details only: no message form. Order and request questions are handled from the Account page.
const paths = [
  { icon: 'truck', title: 'Track an order', text: 'See the status of every order you have placed.', to: '/account', cta: 'Go to my account' },
  features.custom && { icon: 'drop', title: 'Request a perfume', text: 'Ask us to source or make a fragrance that is not on the site.', to: '/custom?mode=request', cta: 'Request a perfume' },
  { icon: 'gift', title: 'Shop the collection', text: 'Explore every fragrance we blend in small batches.', to: '/shop', cta: 'Shop perfumes' },
].filter(Boolean)

export default function Contact() {
  useDocumentTitle('Contact')

  return (
    <>
      <PageHero title="Contact us" subtitle="Reach us by email or phone during opening hours." crumbs={[{ label: 'Contact' }]} />
      <div className="container section section--tight split split--top">
        <Reveal variant="right" className="contact__info">
          <ul className="contact__list">
            {info.map((i) => (
              <li key={i.label}><Icon name={i.icon} size={22} strokeWidth={1.25} /><div><span>{i.label}</span><strong>{i.value}</strong></div></li>
            ))}
          </ul>
          <SmartImage src="/images/lifestyle/banner-lifestyle.jpg" alt="Friends sharing a fragrance" ratio="4 / 3" position="72% 40%" />
        </Reveal>
        <Reveal variant="left" delay={120}>
          <div className="form">
            <h3>Need help?</h3>
            {paths.map((p) => (
              <div key={p.title} className="card contact__path">
                <Icon name={p.icon} size={26} strokeWidth={1.25} />
                <div>
                  <h3>{p.title}</h3>
                  <p className="muted small">{p.text}</p>
                </div>
                <Link to={p.to} className="btn btn--small">{p.cta}</Link>
              </div>
            ))}
          </div>
        </Reveal>
      </div>
    </>
  )
}
