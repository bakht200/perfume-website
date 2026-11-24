import { useEffect } from 'react'

export function useDocumentTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} | SHAHS LEGACY Fragrances` : 'SHAHS LEGACY Fragrances | Perfume'
  }, [title])
}
