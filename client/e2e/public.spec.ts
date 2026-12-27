import { expect, mockApi, test, unauthenticated } from './fixtures'

test.describe('public pages and branding', () => {
  test.beforeEach(async ({ page }) => {
    await mockApi(page, { 'GET /auth/me': unauthenticated, 'GET /jobs': { body: { jobs: [], total: 0, page: 1, limit: 20 } } })
  })

  test('landing page carries the RoundBridge brand and metadata', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveTitle('RoundBridge — Connecting talent to opportunity')
    await expect(page.getByRole('banner').getByText('RoundBridge', { exact: true })).toBeVisible()
    await expect(page.locator('body')).not.toContainText(/the ledger/i)
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', '/og-image.png')
    await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', '/favicon.svg')
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /recruitment/i)
  })

  test('brand assets are served', async ({ request }) => {
    for (const path of ['/favicon.svg', '/og-image.png', '/apple-touch-icon.png', '/brand/roundbridge-mark.svg']) {
      const response = await request.get(path)
      expect(response.status(), path).toBe(200)
    }
  })

  test('visitors can reach registration and sign-in from the landing page', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('banner').getByRole('link', { name: /get started|create account|sign up/i }).first().click()
    await expect(page).toHaveURL(/\/register$/)
    await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible()
    await page.getByRole('link', { name: 'Sign in' }).click()
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
  })

  test('the job board handles an empty result', async ({ page }) => {
    await page.goto('/jobs')
    await expect(page.getByRole('banner').getByText('RoundBridge', { exact: true })).toBeVisible()
  })

  for (const path of ['/', '/login', '/register', '/jobs']) {
    test(`${path} has no horizontal overflow`, async ({ page }) => {
      await page.goto(path)
      await page.waitForLoadState('networkidle')
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow).toBeLessThanOrEqual(0)
    })
  }

  test('dark theme applies from the saved preference and the brand stays visible', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('theme', 'dark'))
    await page.goto('/')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    const background = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)
    expect(background).not.toBe('rgb(251, 247, 240)')
    await expect(page.getByRole('banner').getByText('RoundBridge', { exact: true })).toBeVisible()
  })

  test('theme can be changed from the header', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Change theme' }).click()
    await page.getByRole('menuitem', { name: /dark/i }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    expect(await page.evaluate(() => localStorage.getItem('theme'))).toBe('dark')
  })
})
