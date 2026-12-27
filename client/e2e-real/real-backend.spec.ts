import { readFileSync } from 'node:fs'
import { test, expect, type Page } from '@playwright/test'

// Synthetic accounts created by `npm run seed:dev` (local databases only).
const SEED_PASSWORD = process.env.E2E_SEED_PASSWORD ?? 'seed-password-1'
const CANDIDATE = 'candidate.jordan-ellis@seed.dev'
const RECRUITER = 'recruiter.technova@seed.dev'

test.beforeEach(async ({ page }) => {
  const errors: Error[] = []
  page.on('pageerror', (error) => errors.push(error))
  ;(page as Page & { __errors?: Error[] }).__errors = errors
})

test.afterEach(async ({ page }) => {
  expect((page as Page & { __errors?: Error[] }).__errors ?? [], 'uncaught errors in the page').toEqual([])
})

async function signIn(page: Page, email: string) {
  await page.goto('/login')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(SEED_PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()
}

async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow, `horizontal overflow on ${page.url()}`).toBeLessThanOrEqual(0)
}

async function capture(page: Page, project: string, name: string) {
  for (const theme of ['light', 'dark'] as const) {
    await page.evaluate((value) => {
      localStorage.setItem('theme', value)
      document.documentElement.setAttribute('data-theme', value)
    }, theme)
    await page.screenshot({ path: `test-results/real/screenshots/${project}-${theme}-${name}.png` })
  }
}

test('registration requires email verification and the emailed link signs the user in', async ({ page }, info) => {
  const logPath = process.env.E2E_SERVER_LOG
  test.skip(!logPath, 'E2E_SERVER_LOG not set')
  const email = `e2e.${info.project.name}.${Date.now()}@example.test`

  await page.goto('/register')
  await page.getByLabel('Full name').fill('E2E Candidate')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel(/^Password/).fill('secure-pass-1')
  await page.getByLabel('Confirm password').fill('secure-pass-1')
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible()

  // Unverified accounts cannot sign in yet.
  await page.goto('/login')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill('secure-pass-1')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('alert')).toContainText('verify your email')

  // Without SMTP the development server prints the email, including the link.
  let token: string | undefined
  await expect
    .poll(() => {
      const log = readFileSync(logPath!, 'utf8')
      const start = log.lastIndexOf(`to=${email}`)
      token = start >= 0 ? log.slice(start).match(/verify-email\?token=([A-Za-z0-9_-]+)/)?.[1] : undefined
      return token
    })
    .toBeTruthy()

  await page.goto(`/verify-email?token=${token}`)
  await expect(page).toHaveURL(/\/dashboard$/)
  await page.goto('/settings')
  await expect(page.getByText(`${email} is verified.`)).toBeVisible()

  // The link is single-use.
  await page.goto(`/verify-email?token=${token}`)
  await expect(page.getByRole('alert')).toBeVisible()
})

test('candidate workspace renders with real data', async ({ page }, info) => {
  await signIn(page, CANDIDATE)
  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(page.getByText('RoundBridge', { exact: true }).first()).toBeVisible()
  await page.waitForLoadState('networkidle')
  await expectNoHorizontalOverflow(page)
  await capture(page, info.project.name, 'candidate-dashboard')

  await page.goto('/jobs')
  await expect(page.getByRole('heading', { name: 'Jobs', level: 1 })).toBeVisible()
  await expect(page.getByRole('link').filter({ hasText: /engineer|developer|designer/i }).first()).toBeVisible()
  await expectNoHorizontalOverflow(page)
  await capture(page, info.project.name, 'candidate-jobs')

  await page.goto('/applications')
  await expect(page.getByRole('heading', { name: 'My Applications' })).toBeVisible()
  await page.waitForLoadState('networkidle')
  await expectNoHorizontalOverflow(page)
  await capture(page, info.project.name, 'candidate-applications')

  await page.goto('/settings')
  await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Account security' })).toBeVisible()
  await expectNoHorizontalOverflow(page)

  // Role guard with a real session: candidates cannot open the recruiter workspace.
  await page.goto('/recruiter/dashboard')
  await expect(page).not.toHaveURL(/\/recruiter\//)
})

test('recruiter workspace renders with real data', async ({ page }, info) => {
  await signIn(page, RECRUITER)
  await expect(page).toHaveURL(/\/recruiter\/dashboard$/)
  await page.waitForLoadState('networkidle')
  await expectNoHorizontalOverflow(page)
  await capture(page, info.project.name, 'recruiter-dashboard')

  await page.goto('/recruiter/jobs')
  await expect(page.getByRole('heading', { name: 'Jobs', level: 1 })).toBeVisible()
  await page.waitForLoadState('networkidle')
  await expectNoHorizontalOverflow(page)
  await capture(page, info.project.name, 'recruiter-jobs')

  await page.goto('/recruiter/candidates')
  await expect(page.getByRole('heading', { name: 'Candidates' })).toBeVisible()
  await page.waitForLoadState('networkidle')
  await expectNoHorizontalOverflow(page)

  await page.goto('/recruiter/settings')
  await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible()

  await page.goto('/dashboard')
  await expect(page).toHaveURL(/\/recruiter\/dashboard$/)
})

test('state-changing requests from another origin are rejected; same-origin logout works', async ({ page }) => {
  await signIn(page, CANDIDATE)
  await expect(page).toHaveURL(/\/dashboard$/)

  const forged = await page.request.post('/api/v1/auth/logout', { headers: { Origin: 'https://evil.example' } })
  expect(forged.status()).toBe(403)
  expect((await forged.json()).error.code).toBe('CSRF_REJECTED')

  const status = await page.evaluate(async () => (await fetch('/api/v1/auth/logout', { method: 'POST', credentials: 'include' })).status)
  expect(status).toBe(200)
  await page.goto('/settings')
  await expect(page).toHaveURL(/\/login$/)
})
