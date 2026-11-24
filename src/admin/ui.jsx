import { Link } from 'react-router-dom'
import Icon from '../components/ui/Icon'

export const fmtDate = (iso) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
export const fmtDateTime = (iso) => new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

export function PageHead({ title, sub, back, children }) {
  return (
    <header className="a-head">
      <div>
        {back && <Link to={back.to} className="a-back"><Icon name="arrow-left" size={14} /> {back.label}</Link>}
        <h1>{title}</h1>
        {sub && <p className="muted">{sub}</p>}
      </div>
      {children && <div className="a-head__actions">{children}</div>}
    </header>
  )
}

export function Empty({ icon = 'box', text, children }) {
  return (
    <div className="a-empty">
      <Icon name={icon} size={36} strokeWidth={1} />
      <p>{text}</p>
      {children}
    </div>
  )
}

export function Skeleton({ rows = 4 }) {
  return <div className="a-card">{Array.from({ length: rows }, (_, i) => <div key={i} className="skeleton skeleton--line" style={{ height: 18 }} />)}</div>
}

// Segmented filter chips: items = [{id, label, count}]
export function Filters({ items, value, onChange }) {
  return (
    <div className="a-filters" role="tablist">
      {items.map((i) => (
        <button key={i.id} type="button" role="tab" aria-selected={value === i.id} className={value === i.id ? 'is-active' : ''} onClick={() => onChange(i.id)}>
          {i.label}{i.count != null && <em>{i.count}</em>}
        </button>
      ))}
    </div>
  )
}
