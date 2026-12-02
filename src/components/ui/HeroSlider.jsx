import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import SmartImage from './SmartImage'
import Icon from './Icon'
import { features } from '../../lib/features'

const slides = [
  {
    id: 'signature',
    image: '/images/hero/hero-1.jpg',
    position: '70% 30%',
    bg: '#f3e6d3',
    tone: 'light',
    eyebrow: 'The New Collection',
    title: 'Find your signature scent',
    text: 'Luxury perfumes crafted with rare ingredients and a legacy of tradition.',
    cta: { to: '/shop', label: 'Shop now' },
    alt: { to: '/scents', label: 'Explore scents' },
  },
  {
    id: 'rose',
    image: '/images/hero/hero-2.jpg',
    position: '78% 25%',
    bg: '#f4dcd6',
    tone: 'light',
    eyebrow: 'The Rose Edit',
    title: 'Soft, romantic, unforgettable',
    text: 'Damask rose, peony and white musk — a floral story told in every drop.',
    cta: { to: '/scents?family=floral', label: 'Discover florals' },
    alt: { to: '/shop?category=women', label: 'Shop for her' },
  },
  {
    id: 'night',
    image: '/images/hero/hero-3.jpg',
    position: '72% 25%',
    bg: '#1d1812',
    tone: 'dark',
    eyebrow: 'After Dark',
    title: 'Amber, velvet & midnight woods',
    text: 'Rich, warm and magnetic fragrances made for evenings that never end.',
    cta: { to: '/scents?family=oriental', label: 'Shop evening scents' },
    alt: { to: '/shop?category=men', label: 'Shop for him' },
  },
  features.custom && {
    id: 'custom',
    image: '/images/hero/hero-4.jpg',
    position: '72% 35%',
    bg: '#f1e4d0',
    tone: 'light',
    eyebrow: 'Made for you',
    title: 'Create a perfume that is yours alone',
    text: 'Blend your own signature scent, or tell us any perfume you love and we will make it at our best price.',
    cta: { to: '/custom', label: 'Create your own' },
    alt: { to: '/custom?mode=request', label: 'Request a perfume' },
  },
].filter(Boolean)

export default function HeroSlider() {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const touchX = useRef(null)
  const go = (n) => setIndex((n + slides.length) % slides.length)

  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (paused || reduce) return undefined
    const t = setTimeout(() => setIndex((v) => (v + 1) % slides.length), 7000)
    return () => clearTimeout(t)
  }, [paused, index])

  const onTouchEnd = (e) => {
    if (touchX.current == null) return
    const dx = e.changedTouches[0].clientX - touchX.current
    if (Math.abs(dx) > 50) go(index + (dx < 0 ? 1 : -1))
    touchX.current = null
  }

  return (
    <section
      className="hero"
      aria-roledescription="carousel"
      aria-label="Featured collections"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onTouchStart={(e) => { touchX.current = e.touches[0].clientX }}
      onTouchEnd={onTouchEnd}
    >
      <div className="hero__track" style={{ transform: `translateX(-${index * 100}%)` }}>
        {slides.map((s, i) => {
          const active = i === index
          return (
            <div key={s.id} className={`hero__slide ${active ? 'is-active' : ''}`} data-tone={s.tone} style={{ '--hero-bg': s.bg }} aria-hidden={!active} inert={!active} role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${slides.length}`}>
              <div className="hero__media">
                <SmartImage src={s.image} alt="" fill priority={i === 0} position={s.position} />
              </div>
              <div className="container hero__content">
                <p className="eyebrow hero__anim" style={{ '--i': 0 }}>{s.eyebrow}</p>
                <h1 className="hero__title hero__anim" style={{ '--i': 1 }}>{s.title}</h1>
                <p className="hero__text hero__anim" style={{ '--i': 2 }}>{s.text}</p>
                <div className="hero__cta hero__anim" style={{ '--i': 3 }}>
                  <Link to={s.cta.to} className={`btn ${s.tone === 'dark' ? 'btn--light' : ''}`}>{s.cta.label}</Link>
                  <Link to={s.alt.to} className="hero__link">{s.alt.label} <Icon name="arrow" size={16} /></Link>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      <button type="button" className="hero__arrow hero__arrow--prev" onClick={() => go(index - 1)} aria-label="Previous slide"><Icon name="arrow-left" size={20} /></button>
      <button type="button" className="hero__arrow hero__arrow--next" onClick={() => go(index + 1)} aria-label="Next slide"><Icon name="arrow" size={20} /></button>

      <div className="hero__dots" data-tone={slides[index].tone}>
        {slides.map((s, i) => (
          <button key={s.id} type="button" className={i === index ? 'is-active' : ''} onClick={() => go(i)} aria-label={`Go to slide ${i + 1}`} aria-current={i === index}>
            <span key={`${i}-${index === i}-${paused}`} className={paused ? 'is-static' : ''} />
          </button>
        ))}
      </div>
    </section>
  )
}
