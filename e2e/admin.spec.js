import { expect, test } from '@playwright/test'

// Uses the demo admin until Phase B replaces it with Supabase Auth.
async function signIn(page) {
  await page.goto('/admin/login')
  await page.getByLabel('Email').fill('admin@shahlegacy.com')
  await page.getByLabel('Password').fill('admin123')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/admin$/)
}

test.describe('admin', () => {
  test('admin routes redirect to login when signed out', async ({ page }) => {
    await page.goto('/admin/orders')
    await expect(page).toHaveURL(/\/admin\/login/)
  })

  test('wrong password is rejected', async ({ page }) => {
    await page.goto('/admin/login')
    await page.getByLabel('Email').fill('admin@shahlegacy.com')
    await page.getByLabel('Password').fill('wrong')
    await page.getByRole('button', { name: 'Sign in' }).click()
    await expect(page.getByRole('alert')).toHaveText('Incorrect email or password.')
  })

  test('custom requests are hidden from the admin while the feature flag is off', async ({ page }) => {
    await signIn(page)
    await expect(page.getByRole('link', { name: /Custom requests/ })).toHaveCount(0)
  })

  test('an order placed on the storefront shows up and can be moved forward', async ({ page }) => {
    await page.goto('/product/velvet-musk')
    await page.locator('main').getByRole('button', { name: 'Add to bag' }).first().click()
    await page.goto('/checkout')
    await page.getByLabel('Full name').fill('Omar Farooq')
    await page.getByLabel('Phone').fill('03211234567')
    await page.getByLabel('Email').fill('omar@example.com')
    await page.getByLabel('Address').fill('5 Clifton Block 2')
    await page.getByLabel('City').fill('Karachi')
    await page.getByRole('button', { name: 'Place order' }).click()
    const orderId = (await page.getByText(/Order SL-\d+/).textContent()).match(/SL-\d+/)[0]

    await signIn(page)
    await page.goto('/admin/orders')
    await page.getByRole('link', { name: new RegExp(orderId) }).first().click()
    await expect(page.getByRole('heading', { name: `Order ${orderId}` })).toBeVisible()
    await page.getByRole('button', { name: 'Confirm order' }).click()
    await page.getByRole('button', { name: 'Confirm', exact: true }).click()
    await expect(page.getByRole('status')).toContainText('confirmed')
  })
})
