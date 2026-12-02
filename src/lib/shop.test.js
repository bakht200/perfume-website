import { describe, expect, it } from 'vitest'
import { cap, shippingFor } from './shop'

describe('shippingFor', () => {
  it('is free on an empty bag and above the threshold', () => {
    expect(shippingFor(0)).toBe(0)
    expect(shippingFor(10000)).toBe(0)
  })

  it('charges below the threshold', () => {
    expect(shippingFor(9999.99)).toBe(250)
  })
})

describe('cap', () => {
  it('capitalises safely', () => {
    expect(cap('woody')).toBe('Woody')
    expect(cap('')).toBe('')
    expect(cap(undefined)).toBe('')
  })
})
