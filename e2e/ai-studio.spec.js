import { expect, test } from '@playwright/test'

// Demo mode: no real AI runs, the photo comes back unchanged. This checks the screens and the safety checklist.
async function loginAdmin(page) {
  await page.goto('/admin/login')
  await page.getByLabel('Email').fill('admin@shahlegacy.com')
  await page.getByLabel('Password').fill('admin123')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL(/\/admin$/)
}

const PHOTO = {
  name: 'bottle.png',
  mimeType: 'image/png',
  buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'),
}

test.describe('AI photo studio', () => {
  test('generate, tick the checklist, then use an option as the main photo', async ({ page }) => {
    await loginAdmin(page)
    await page.goto('/admin/products')
    await page.getByRole('link', { name: /^Edit /i }).first().click()

    await expect(page.getByRole('heading', { name: 'AI photo studio' })).toBeVisible()
    await expect(page.getByText('Demo mode: no real AI runs here')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Generate' })).toBeDisabled()

    await page.getByLabel('Bottle photo').setInputFiles(PHOTO)
    await page.getByLabel('How many options').selectOption('2')
    await page.getByRole('button', { name: 'Generate' }).click()

    await expect(page.getByRole('heading', { name: 'Compare, then choose' })).toBeVisible()
    const use = page.getByRole('button', { name: 'Use as main photo' })
    await expect(use).toHaveCount(2)
    await expect(use.first()).toBeDisabled() // must confirm the bottle matches first

    await page.getByLabel(/I checked that the bottle shape/).check()
    await use.first().click()
    await expect(page.getByText(/Photo selected\. Press/)).toBeVisible()
    await expect(page.getByAltText('Product preview')).toHaveAttribute('src', /^data:image/)
  })

  test('writing your own prompt requires some text before generating', async ({ page }) => {
    await loginAdmin(page)
    await page.goto('/admin/products')
    await page.getByRole('link', { name: /^Edit /i }).first().click()
    await page.getByLabel('Bottle photo').setInputFiles(PHOTO)
    await page.getByLabel('Look').selectOption({ label: 'Write my own prompt…' })
    await expect(page.getByLabel('Your prompt *')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Generate' })).toBeDisabled()
    await page.getByLabel('Your prompt *').fill('on a dark velvet cushion with candle light')
    await expect(page.getByRole('button', { name: 'Generate' })).toBeEnabled()
    await page.getByRole('button', { name: 'Generate' }).click()
    await expect(page.getByRole('heading', { name: 'Compare, then choose' })).toBeVisible()
  })

  test('clean-background mode hides the style picker; new products have no studio yet', async ({ page }) => {
    await loginAdmin(page)
    await page.goto('/admin/products')
    await page.getByRole('link', { name: /^Edit /i }).first().click()
    await expect(page.getByLabel('Look')).toBeVisible()
    await page.getByLabel('Clean background').check()
    await expect(page.getByLabel('Look')).toHaveCount(0)

    await page.goto('/admin/products/new')
    await expect(page.getByRole('heading', { name: 'AI photo studio' })).toHaveCount(0)
  })
})
