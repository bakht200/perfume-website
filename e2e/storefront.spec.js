import { expect, test } from '@playwright/test'

test.describe('storefront', () => {
  test('home page loads with the hero and featured perfumes', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveTitle(/Shahs Legacy/i)
    await expect(page.getByRole('link', { name: 'Shop now' }).first()).toBeVisible()
    await expect(page.locator('.pc').first()).toBeVisible()
  })

  test('"Create your own" is hidden while the feature flag is off', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('a[href*="/custom"]')).toHaveCount(0)
    await page.goto('/custom')
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/faded away/i)
  })

  test('shop lists every live perfume and filters by category', async ({ page }) => {
    await page.goto('/shop')
    await expect(page.locator('.pc')).toHaveCount(8)
    await page.goto('/shop?category=women')
    await expect(page.locator('.pc')).toHaveCount(3)
  })

  test('buyer can order a perfume with cash on delivery', async ({ page }) => {
    await page.goto('/product/royal-oud')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Royal Oud')
    await page.locator('main').getByRole('button', { name: 'Add to bag' }).first().click()

    await page.goto('/checkout')
    await page.getByLabel('Full name').fill('Ayesha Khan')
    await page.getByLabel('Phone').fill('03001234567')
    await page.getByLabel('Email').fill('ayesha@example.com')
    await page.getByLabel('Address').fill('12 Rose Garden Road')
    await page.getByLabel('City').fill('Lahore')
    await page.getByRole('button', { name: 'Place order' }).click()

    await expect(page).toHaveURL(/order-confirmation/)
    await expect(page.getByRole('heading', { name: 'Thank you for your order' })).toBeVisible()
    await expect(page.getByText(/Order SL-\d+/)).toBeVisible()
  })

  test('checkout with an empty bag points back to the shop', async ({ page }) => {
    await page.goto('/checkout')
    await expect(page.getByText('Nothing to checkout yet.')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Shop perfumes' })).toBeVisible()
  })

  test('unknown pages show the 404 page', async ({ page }) => {
    await page.goto('/definitely-not-a-page')
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/faded away/i)
  })
})
