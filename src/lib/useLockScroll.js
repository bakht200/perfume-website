import { useEffect } from 'react'

// Prevents the page behind a drawer/overlay from scrolling.
export function useLockScroll(active) {
  useEffect(() => {
    if (!active) return undefined
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [active])
}
