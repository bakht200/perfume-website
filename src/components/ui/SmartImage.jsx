import { useState } from 'react'

// Shows the real image if it exists in /public/images, otherwise an elegant
// placeholder so the layout works before Figma images are dropped in.
export default function SmartImage({ src, alt, className = '', ratio = '4 / 5' }) {
  const [failed, setFailed] = useState(!src)

  if (failed) {
    return (
      <div className={`smart-image smart-image--placeholder ${className}`} style={{ aspectRatio: ratio }} role="img" aria-label={alt}>
        <span>{alt}</span>
      </div>
    )
  }
  return (
    <img
      className={`smart-image ${className}`}
      style={{ aspectRatio: ratio }}
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  )
}
