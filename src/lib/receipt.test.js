import { describe, expect, it } from 'vitest'
import { amountDue, paymentLabel } from './receipt'

describe('amountDue', () => {
  it('asks cash-on-delivery customers to pay the full total', () => {
    expect(amountDue({ payment: 'cod', status: 'packed', total: 250 })).toBe(250)
    expect(amountDue({ payment: 'cod', status: 'dispatched', total: 250 })).toBe(250)
  })

  it('asks for nothing once delivered or refunded', () => {
    expect(amountDue({ payment: 'cod', status: 'delivered', total: 250 })).toBe(0)
    expect(amountDue({ payment: 'cod', status: 'refunded', total: 250 })).toBe(0)
  })

  it('asks for nothing on card orders', () => {
    expect(amountDue({ payment: 'card', status: 'packed', total: 250 })).toBe(0)
  })

  it('reads the payment method from any order shape', () => {
    expect(amountDue({ customer: { payment: 'cod' }, status: 'pending', total: 99 })).toBe(99)
    expect(amountDue({ payment_method: 'card', status: 'pending', total: 99 })).toBe(0)
  })
})

describe('paymentLabel', () => {
  it('labels both methods', () => {
    expect(paymentLabel({ payment: 'cod' })).toBe('Cash on delivery')
    expect(paymentLabel({ payment: 'card' })).toBe('Card')
  })
})
