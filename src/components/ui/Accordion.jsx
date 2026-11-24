import { useState } from 'react'
import Icon from './Icon'

export default function Accordion({ items }) {
  const [open, setOpen] = useState(0)
  return (
    <div className="accordion">
      {items.map((item, i) => (
        <div key={item.title} className={`accordion__item ${open === i ? 'is-open' : ''}`}>
          <button type="button" className="accordion__head" aria-expanded={open === i} onClick={() => setOpen(open === i ? -1 : i)}>
            <span>{item.title}</span>
            <Icon name="chevron" size={18} />
          </button>
          <div className="accordion__body"><div>{item.content}</div></div>
        </div>
      ))}
    </div>
  )
}
