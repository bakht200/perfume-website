import { useEffect, useState } from 'react'

// Tiny data-loading hook: runs `fn` whenever `deps` change.
export function useAsync(fn, deps) {
  const [state, setState] = useState({ data: null, loading: true, error: null })

  useEffect(() => {
    let cancelled = false
    setState((s) => ({ ...s, loading: true }))
    fn()
      .then((data) => !cancelled && setState({ data, loading: false, error: null }))
      .catch((error) => !cancelled && setState({ data: null, loading: false, error }))
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  return state
}

// Store currency is Pakistani Rupee (PKR). Whole rupees, decimals only when present.
const rupees = new Intl.NumberFormat('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })
export const formatPrice = (n) => `PKR ${rupees.format(Number(n) || 0)}`
