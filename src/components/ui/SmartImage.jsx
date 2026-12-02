import { useEffect, useRef, useState } from 'react'
import { asset } from '../../lib/asset'

// Fades the real image in once loaded; falls back to an elegant placeholder if the
// file is missing. Pass `fill` to cover an absolutely-positioned parent.
export default function SmartImage({ src, alt, className = '', ratio = '3 / 4', fill = false, priority = false, position, style }) {
  const [failed, setFailed] = useState(!src)
  const [loaded, setLoaded] = useState(false)
  const ref = useRef(null)
  const sizing = fill ? undefined : { aspectRatio: ratio }

  useEffect(() => {
    if (ref.current?.complete && ref.current.naturalWidth > 0) setLoaded(true)
  }, [src])

  if (failed) {
    return (
      <div
        className={`smart-image smart-image--placeholder is-loaded ${fill ? 'smart-image--fill' : ''} ${className}`}
        style={{ ...sizing, ...style }}
        {...(alt ? { role: 'img', 'aria-label': alt } : { 'aria-hidden': 'true' })}
      >
        <span>{alt}</span>
      </div>
    )
  }
  return (
    <img
      ref={ref}
      className={`smart-image ${fill ? 'smart-image--fill' : ''} ${loaded ? 'is-loaded' : ''} ${className}`}
      style={{ ...sizing, objectPosition: position, ...style }}
      src={asset(src)}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      onLoad={() => setLoaded(true)}
      onError={() => setFailed(true)}
    />
  )
}
