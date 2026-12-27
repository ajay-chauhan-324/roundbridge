import { expect, makeUser, mockApi, test, unauthenticated } from './fixtures'

test.describe('registration, verification and sign-in', () => {
  test('a new candidate is asked to verify their email; no session is created', async ({ page }) => {
    const requests = await mockApi(page, {
      'GET /auth/me': unauthenticated,
      'POST /auth/register': { status: 202, body: { status: 'verification_required', message: 'Check your email.' } },
      'POST /auth/resend-verification': { status: 202, body: { status: 'sent' } },
    })
    await page.goto('/register')
    await page.getByLabel('Full name').fill('Casey Candidate')
    await page.getByLabel('Email').fill('casey@example.test')
    await page.getByLabel('Password', { exact: false }).first().fill('secure-pass-1')
    await page.getByLabel('Confirm password').fill('secure-pass-1')
    await page.getByRole('button', { name: 'Create account' }).click()

    await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible()
    await expect(page.getByText('casey@example.test')).toBeVisible()
    await page.getByRole('button', { name: 'Resend the link' }).click()
    await expect(page.getByRole('button', { name: 'Link sent again' })).toBeDisabled()

    const register = requests.find((r) => r.path === '/auth/register')
    expect(register?.body).toMatchObject({ email: 'casey@example.test', accountType: 'candidate' })
    await expect(page).toHaveURL(/\/register$/)
  })

  test('the verification link signs the user in', async ({ page }) => {
    let verified = false
    await mockApi(page, {
      'POST /auth/verify-email': () => {
        verified = true
        return { body: { user: makeUser() } }
      },
      'GET /auth/me': () => (verified ? { body: { user: makeUser() } } : unauthenticated),
    })
    await page.goto('/verify-email?token=e2e-token')
    await expect(page).toHaveURL(/\/dashboard$/)
    await expect(page.getByRole('banner').getByText('RoundBridge', { exact: true })).toBeVisible()
  })

  test('an expired verification link explains what to do', async ({ page }) => {
    await mockApi(page, {
      'POST /auth/verify-email': { status: 400, body: { error: { code: 'INVALID_TOKEN', message: 'This verification link is invalid or has expired.' } } },
    })
    await page.goto('/verify-email?token=expired')
    await expect(page.getByRole('alert')).toContainText('invalid or has expired')
  })

  test('an unverified account can request a new link from sign-in', async ({ page }) => {
    const requests = await mockApi(page, {
      'GET /auth/me': unauthenticated,
      'POST /auth/login': { status: 403, body: { error: { code: 'EMAIL_NOT_VERIFIED', message: 'Please verify your email address before signing in.' } } },
      'POST /auth/resend-verification': { status: 202, body: { status: 'sent' } },
    })
    await page.goto('/login')
    await page.getByLabel('Email').fill('casey@example.test')
    await page.getByLabel('Password').fill('secure-pass-1')
    await page.getByRole('button', { name: 'Sign in' }).click()
    await expect(page.getByRole('alert')).toContainText('verify your email')
    await page.getByRole('button', { name: 'Send a new verification link' }).click()
    await expect(page.getByRole('button', { name: /Verification link sent/ })).toBeVisible()
    expect(requests.filter((r) => r.path === '/auth/resend-verification')).toHaveLength(1)
  })

  test('a recruiter lands in the recruiter workspace after sign-in', async ({ page }) => {
    const recruiter = makeUser({ accountType: 'recruiter', companyId: 'c_e2e_1', name: 'Riley Recruiter' })
    let signedIn = false
    await mockApi(page, {
      'GET /auth/me': () => (signedIn ? { body: { user: recruiter } } : unauthenticated),
      'POST /auth/login': () => {
        signedIn = true
        return { body: { user: recruiter } }
      },
    })
    await page.goto('/login')
    await page.getByLabel('Email').fill('riley@example.test')
    await page.getByLabel('Password').fill('secure-pass-1')
    await page.getByRole('button', { name: 'Sign in' }).click()
    await expect(page).toHaveURL(/\/recruiter\/dashboard$/)
    await expect(page.getByText('Recruiter', { exact: false }).first()).toBeVisible()
  })

  test('protected pages send signed-out visitors to sign in', async ({ page }) => {
    await mockApi(page, { 'GET /auth/me': unauthenticated })
    await page.goto('/settings')
    await expect(page).toHaveURL(/\/login$/)
    await page.goto('/recruiter/jobs')
    await expect(page).toHaveURL(/\/login$/)
  })
})
