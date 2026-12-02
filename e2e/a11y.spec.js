import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { loginWithOrders } from './helpers'

const pages = ['/', '/shop', '/product/royal-oud', '/scents', '/bag', '/checkout', '/about', '/contact', '/admin/login']
const adminPages = ['/admin', '/admin/orders', '/admin/orders/SL-T-1', '/admin/reports', '/admin/receipts?ids=SL-T-1,SL-T-2', '/admin/receipts?ids=SL-T-1&type=slip']

for (const path of [...pages, ...adminPages]) {
  test(`no serious accessibility violations on ${path}`, async ({ page }) => {
    // Reduced motion skips fade-in animations, so contrast is measured on the final colours.
    await page.emulateMedia({ reducedMotion: 'reduce' })
    if (adminPages.includes(path)) await loginWithOrders(page)
    await page.goto(path)
    await page.waitForLoadState('networkidle')
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
    const serious = violations
      .filter((v) => v.impact === 'serious' || v.impact === 'critical')
      .map((v) => `${v.id}: ${v.help} → ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`)
    expect(serious).toEqual([])
  })
}
