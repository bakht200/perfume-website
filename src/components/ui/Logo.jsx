import { Link } from 'react-router-dom'

// Brand lockup that matches the sticker: SHAHS (serif) over LEGACY (tracked serif), FRAGRANCES in gold sans.
export default function Logo({ variant = 'dark', size = 'md', onClick }) {
  return (
    <Link to="/" className={`logo logo--${variant} logo--${size}`} aria-label="SHAHS LEGACY Fragrances — home" onClick={onClick}>
      <span className="logo__name">Shahs</span>
      <span className="logo__legacy">Legacy</span>
      <span className="logo__tag">Fragrances</span>
    </Link>
  )
}
