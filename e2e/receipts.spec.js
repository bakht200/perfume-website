import { expect, test } from '@playwright/test'
import { loginWithOrders } from './helpers'

test.describe('receipts', () => {
  test.beforeEach(async ({ page }) => {
    await loginWithOrders(page)
  })

  test('an order has a printable receipt with what the courier must collect', async ({ page }) => {
    await page.goto('/admin/orders/SL-T-1')
    await page.getByRole('link', { name: 'Print receipt' }).click()
    await expect(page).toHaveURL(/\/admin\/receipts\?ids=SL-T-1/)

    const receipt = page.getByRole('article', { name: 'Receipt SL-T-1' })
    await expect(receipt).toBeVisible()
    await expect(receipt).toContainText('Ayesha Khan')
    await expect(receipt).toContainText('12 Rose Garden Road')
    await expect(receipt).toContainText('Royal Oud')
    await expect(receipt).toContainText('Velvet Musk')
    await expect(receipt).toContainText('PKR 330')
    await expect(receipt).toContainText('Please pay PKR 330')
    await expect(receipt).toContainText('Cash on delivery')
  })

  test('a delivered cash order shows as paid, a dispatched one shows the tracking number', async ({ page }) => {
    await page.goto('/admin/receipts?ids=SL-T-3,SL-T-2')
    await expect(page.getByRole('article', { name: 'Receipt SL-T-3' })).toContainText('Paid')
    await expect(page.getByRole('article', { name: 'Receipt SL-T-3' })).not.toContainText('Please pay')
    const dispatched = page.getByRole('article', { name: 'Receipt SL-T-2' })
    await expect(dispatched).toContainText('TCS123')
    await expect(dispatched).toContainText('Please pay PKR 103')
  })

  test('the packing slip has no prices', async ({ page }) => {
    await page.goto('/admin/receipts?ids=SL-T-1')
    await page.getByRole('tab', { name: /Packing slip/ }).click()
    const slip = page.getByRole('article', { name: 'Packing slip SL-T-1' })
    await expect(slip).toBeVisible()
    await expect(slip).toContainText('Royal Oud')
    await expect(slip).toContainText('3 items to pack')
    await expect(slip).toContainText('Packed by')
    await expect(slip).not.toContainText('$')
  })

  test('when printing, only the receipt is shown (no menus or buttons)', async ({ page }) => {
    await page.goto('/admin/receipts?ids=SL-T-1')
    await expect(page.getByRole('article', { name: 'Receipt SL-T-1' })).toBeVisible()
    await page.emulateMedia({ media: 'print' })
    await expect(page.getByRole('article', { name: 'Receipt SL-T-1' })).toBeVisible()
    await expect(page.locator('.a-side')).toBeHidden()
    await expect(page.locator('.rcp__bar')).toBeHidden()
    await expect(page.getByRole('button', { name: /Print/ })).toBeHidden()
  })

  test('several receipts can be printed in one go and marked as printed', async ({ page }) => {
    await page.goto('/admin/orders')
    await page.getByRole('button', { name: /Select orders needing a receipt \(1\)/ }).click()
    await expect(page.getByText('1 selected')).toBeVisible()
    await page.getByRole('button', { name: /Select all shown \(5\)/ }).click()
    await expect(page.getByText('5 selected')).toBeVisible()
    await page.getByRole('link', { name: 'Print receipts (5)' }).click()

    await expect(page).toHaveURL(/layout=compact/)
    await expect(page.getByRole('article')).toHaveCount(5)
    await expect(page.getByRole('button', { name: 'Print all 5' })).toBeVisible()

    await page.getByRole('button', { name: 'Mark as printed' }).click()
    await expect(page.getByRole('status')).toContainText('5 receipts marked as printed')
    await expect(page.getByRole('button', { name: 'Mark as printed' })).toHaveCount(0)

    await page.goto('/admin/orders')
    await expect(page.getByText('Receipt printed')).toHaveCount(5)
    await expect(page.getByRole('button', { name: /needing a receipt \(0\)/ })).toBeDisabled()
    await page.goto('/admin/orders/SL-T-1')
    await expect(page.getByText(/Receipt printed/)).toBeVisible()
  })

  test('unknown orders are reported instead of printing blanks', async ({ page }) => {
    await page.goto('/admin/receipts?ids=SL-T-1,SL-NOPE')
    await expect(page.getByRole('alert')).toContainText('SL-NOPE')
    await expect(page.getByRole('article')).toHaveCount(1)
  })

  test('an empty selection explains what to do', async ({ page }) => {
    await page.goto('/admin/receipts')
    await expect(page.getByText(/No orders selected/)).toBeVisible()
    await expect(page.getByRole('button', { name: /^Print/ })).toBeDisabled()
  })
})
