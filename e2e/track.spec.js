import { expect, test } from '@playwright/test'
import { seedOrders } from './helpers'

test.describe('order tracking', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/')
    await page.evaluate((orders) => localStorage.setItem('shah-legacy-orders', JSON.stringify(orders)), seedOrders(new Date()))
  })

  test('a guest can track an order with its number and checkout email', async ({ page }) => {
    await page.goto('/track-order')
    await page.getByLabel('Order number').fill('SL-T-2')
    await page.getByLabel('Email used at checkout').fill('omar@example.com')
    await page.getByRole('button', { name: 'Track order' }).click()
    const result = page.getByRole('region', { name: 'Order SL-T-2' })
    await expect(result).toContainText('On the way')
    await expect(result).toContainText('TCS123')
  })

  test('a wrong email does not reveal the order', async ({ page }) => {
    await page.goto('/track-order')
    await page.getByLabel('Order number').fill('SL-T-2')
    await page.getByLabel('Email used at checkout').fill('someone@else.com')
    await page.getByRole('button', { name: 'Track order' }).click()
    await expect(page.getByRole('alert')).toContainText('We could not find an order')
    await expect(page.getByRole('region', { name: 'Order SL-T-2' })).toHaveCount(0)
  })
})
