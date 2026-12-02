import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  ORDER_FLOW, ORDER_STATUS_IDS, adminActions, canBuyerCancel, canBuyerReturn, canTransition, customerProgress, isFinal,
} from './orderFlow'

const migration = readFileSync(new URL('../../supabase/migrations/20261202000000_init.sql', import.meta.url), 'utf8')

describe('order state machine', () => {
  it('matches public.order_next_statuses() in the database migration', () => {
    const body = migration.match(/function public\.order_next_statuses[\s\S]*?\$\$([\s\S]*?)\$\$/)[1]
    const sql = Object.fromEntries(
      [...body.matchAll(/when '(\w+)'\s+then array\[([^\]]*)\]/g)].map(([, from, list]) => [from, [...list.matchAll(/'(\w+)'/g)].map((m) => m[1])]),
    )
    const js = Object.fromEntries(Object.entries(ORDER_FLOW).filter(([, v]) => v.next.length).map(([k, v]) => [k, v.next]))
    expect(js).toEqual(sql)
  })

  it('matches the status check constraint on public.orders', () => {
    const list = migration.match(/status\s+text not null default 'pending' check \(status in \(([\s\S]*?)\)\)/)[1]
    expect([...list.matchAll(/'(\w+)'/g)].map((m) => m[1]).sort()).toEqual([...ORDER_STATUS_IDS].sort())
  })

  it('only points at known statuses', () => {
    for (const { next } of Object.values(ORDER_FLOW)) next.forEach((s) => expect(ORDER_STATUS_IDS).toContain(s))
  })

  it('cannot skip steps', () => {
    expect(canTransition('pending', 'confirmed')).toBe(true)
    expect(canTransition('pending', 'packed')).toBe(false)
    expect(canTransition('pending', 'dispatched')).toBe(false)
    expect(canTransition('dispatched', 'cancelled')).toBe(false)
    expect(canTransition('nope', 'confirmed')).toBe(false)
  })

  it('knows final states', () => {
    expect(['cancelled', 'returned_to_seller', 'refunded'].every(isFinal)).toBe(true)
    expect(isFinal('delivered')).toBe(false)
  })
})

describe('customerProgress', () => {
  it('maps happy-path statuses to stepper steps', () => {
    expect(customerProgress('pending')).toEqual({ step: 0, exception: null })
    expect(customerProgress('packed').step).toBe(2)
    expect(customerProgress('out_for_delivery').step).toBe(3)
    expect(customerProgress('delivered').step).toBe(4)
  })

  it('explains exceptions', () => {
    expect(customerProgress('delivery_failed').exception).toMatch(/failed/)
    expect(customerProgress('cancelled')).toEqual({ step: -1, exception: 'This order was cancelled.' })
    expect(customerProgress('refunded').step).toBe(4)
  })
})

describe('buyer actions', () => {
  it('can cancel only before packing', () => {
    expect(canBuyerCancel('pending')).toBe(true)
    expect(canBuyerCancel('confirmed')).toBe(true)
    expect(canBuyerCancel('packed')).toBe(false)
  })

  it('can return only inside the window', () => {
    const now = new Date('2026-12-10T12:00:00Z')
    expect(canBuyerReturn({ status: 'delivered', delivered_at: '2026-12-05T12:00:00Z' }, 7, now)).toBe(true)
    expect(canBuyerReturn({ status: 'delivered', delivered_at: '2026-12-01T12:00:00Z' }, 7, now)).toBe(false)
    expect(canBuyerReturn({ status: 'dispatched', delivered_at: null }, 7, now)).toBe(false)
  })
})

describe('adminActions', () => {
  it('requires courier + tracking to dispatch', () => {
    const dispatch = adminActions({ status: 'packed' }).find((a) => a.to === 'dispatched')
    expect(dispatch.required).toEqual(['courier', 'tracking_number'])
  })

  it('requires a reason to cancel', () => {
    expect(adminActions({ status: 'pending' }).find((a) => a.to === 'cancelled').required).toEqual(['note'])
  })

  it('stops retrying after the max delivery attempts', () => {
    expect(adminActions({ status: 'delivery_failed', delivery_attempts: 2 }).map((a) => a.to)).toContain('out_for_delivery')
    expect(adminActions({ status: 'delivery_failed', delivery_attempts: 3 }).map((a) => a.to)).toEqual(['returned_to_seller'])
  })

  it('labels a return rejection clearly', () => {
    const reject = adminActions({ status: 'return_requested' }).find((a) => a.to === 'delivered')
    expect(reject).toMatchObject({ label: 'Reject return', required: ['note'] })
  })

  it('offers nothing on final states', () => {
    expect(adminActions({ status: 'refunded' })).toEqual([])
  })
})
