import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { loginWithOrders } from './helpers'

const stat = (page, label) => page.locator('.a-stat').filter({ has: page.locator('.a-stat__label', { hasText: new RegExp(`^${label}$`) }) })

test.describe('reports', () => {
  test.beforeEach(async ({ page }) => {
    await loginWithOrders(page)
    await page.goto('/admin/reports')
  })

  test('weekly report adds up this week\'s orders correctly', async ({ page }) => {
    await expect(page.getByRole('tab', { name: 'Weekly' })).toHaveAttribute('aria-selected', 'true')
    await expect(stat(page, 'Orders')).toContainText('4')
    await expect(stat(page, 'Net sales')).toContainText('PKR 521') // 330 + 103 + 88, cancelled excluded
    await expect(stat(page, 'Delivered')).toContainText('PKR 88')
    await expect(stat(page, 'In progress')).toContainText('PKR 433')
    await expect(stat(page, 'Cancelled / returned')).toContainText('1')
    await expect(stat(page, 'COD to collect')).toContainText('PKR 103')
    await expect(stat(page, 'COD collected')).toContainText('PKR 88')
    await expect(stat(page, 'Average order')).toContainText('PKR 173.67')
  })

  test('compares with the previous period', async ({ page }) => {
    await expect(stat(page, 'Orders')).toContainText('300% up vs previous period') // 4 vs 1
    await expect(stat(page, 'Net sales')).toContainText('421% up vs previous period') // 521 vs 100
  })

  test('can browse to the previous week and back, but not into the future', async ({ page }) => {
    await expect(page.getByRole('button', { name: 'Next week' })).toBeDisabled()
    await page.getByRole('button', { name: 'Previous week' }).click()
    await expect(stat(page, 'Orders')).toContainText('1')
    await expect(stat(page, 'Net sales')).toContainText('PKR 100')
    await page.getByRole('button', { name: 'Next week' }).click()
    await expect(stat(page, 'Net sales')).toContainText('PKR 521')
  })

  test('shows an empty state for a quiet week', async ({ page }) => {
    await page.getByRole('button', { name: 'Previous week' }).click()
    await page.getByRole('button', { name: 'Previous week' }).click()
    await expect(page.getByText('No orders were placed this week.')).toBeVisible()
    await expect(stat(page, 'Net sales')).toContainText('PKR 0')
  })

  test('has a weekly record and a monthly record of 12 periods each', async ({ page }) => {
    const weekly = page.getByRole('region', { name: 'Weekly record' })
    await expect(weekly.locator('tbody tr')).toHaveCount(12)
    await expect(weekly.getByText('Viewing')).toBeVisible()
    await weekly.getByRole('button', { name: /^Open / }).first().click() // jump to last week
    await expect(stat(page, 'Net sales')).toContainText('PKR 100')

    await page.getByRole('tab', { name: 'Monthly' }).click()
    const monthly = page.getByRole('region', { name: 'Monthly record' })
    await expect(monthly.locator('tbody tr')).toHaveCount(12)
    await expect(monthly.getByText('Viewing')).toBeVisible()
  })

  test('custom date range filters orders', async ({ page }) => {
    await page.getByRole('tab', { name: 'Custom' }).click()
    const sevenDaysAgo = await page.evaluate(() => {
      const d = new Date(Date.now() - 7 * 86400000)
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    })
    await page.getByLabel('From', { exact: true }).fill(sevenDaysAgo)
    await page.getByLabel('To', { exact: true }).fill(sevenDaysAgo)
    await expect(stat(page, 'Orders')).toContainText('1')
    await expect(stat(page, 'Net sales')).toContainText('PKR 100')

    await page.getByLabel('From', { exact: true }).fill('2099-01-02')
    await expect(page.getByRole('alert')).toContainText('valid start and end date')
  })

  test('downloads the orders as CSV, safe to open in a spreadsheet', async ({ page }) => {
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Download orders (CSV)' }).click(),
    ])
    expect(download.suggestedFilename()).toMatch(/^orders-\d{4}-\d{2}-\d{2}_to_\d{4}-\d{2}-\d{2}\.csv$/)
    const csv = (await readFile(await download.path(), 'utf8')).replace(/^\uFEFF/, '')
    const [header, ...rows] = csv.split('\r\n')
    expect(header).toBe('Order,Date,Customer,Phone,Email,City,Address,Items,Units,Subtotal,Shipping,Total,Payment,Status,Courier,Tracking')
    expect(rows).toHaveLength(4)
    expect(csv).toContain('SL-T-2')
    expect(csv).toContain('TCS123')
    expect(csv).toContain("'=SUM(1+1)") // formula neutralised
    expect(csv).not.toContain(',=SUM(1+1)')
  })

  test('downloads the monthly record as CSV', async ({ page }) => {
    await page.getByRole('tab', { name: 'Monthly' }).click()
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Download CSV' }).click(),
    ])
    expect(download.suggestedFilename()).toBe('monthly-record.csv')
    const csv = await readFile(await download.path(), 'utf8')
    expect(csv.split('\r\n')).toHaveLength(13) // header + 12 months
  })

  test('printing the report hides the controls', async ({ page }) => {
    await expect(stat(page, 'Net sales')).toBeVisible()
    await page.emulateMedia({ media: 'print' })
    await expect(page.getByRole('tab', { name: 'Weekly' })).toBeHidden()
    await expect(page.locator('.a-side')).toBeHidden()
    await expect(page.getByText(/Weekly sales report/)).toBeVisible()
    await expect(stat(page, 'Net sales')).toBeVisible()
  })

  test('is reachable from the admin menu', async ({ page }) => {
    await page.goto('/admin')
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
    if (await page.getByRole('button', { name: 'Open menu' }).isVisible()) await page.getByRole('button', { name: 'Open menu' }).click()
    await page.getByRole('link', { name: 'Reports' }).click()
    await expect(page).toHaveURL(/\/admin\/reports/)
  })
})
