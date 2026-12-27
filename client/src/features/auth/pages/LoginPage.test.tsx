import { describe, expect, it } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { LoginPage } from './LoginPage'
import { apiError, makeUser, mockApi, renderRoute, requestBody } from '@/test/utils'

async function signIn(email = 'casey@example.test', password = 'correct-horse-1') {
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('Email'), email)
  await user.type(screen.getByLabelText('Password'), password)
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
  return user
}

describe('LoginPage', () => {
  it('signs a candidate in and opens the candidate dashboard', async () => {
    const fetchSpy = mockApi({ 'POST /auth/login': { body: { user: makeUser() } } })
    const { queryClient } = renderRoute(<LoginPage />, { path: '/login' })

    await signIn()

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/dashboard'))
    expect(requestBody(fetchSpy)).toEqual({ email: 'casey@example.test', password: 'correct-horse-1' })
    expect(queryClient.getQueryData(['user-session'])).toMatchObject({ user: { email: 'casey@example.test' } })
  })

  it('sends recruiters to the recruiter dashboard', async () => {
    mockApi({ 'POST /auth/login': { body: { user: makeUser({ accountType: 'recruiter' }) } } })
    renderRoute(<LoginPage />, { path: '/login' })
    await signIn()
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/recruiter/dashboard'))
  })

  it('returns to the page that required sign-in only when it belongs to the account role', async () => {
    mockApi({ 'POST /auth/login': { body: { user: makeUser({ accountType: 'recruiter' }) } } })
    renderRoute(<LoginPage />, { path: '/login', state: { from: '/interviews' } })
    await signIn()
    // A candidate route must never be the landing page for a recruiter.
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/recruiter/dashboard'))
  })

  it('honours a role-matching return path', async () => {
    mockApi({ 'POST /auth/login': { body: { user: makeUser() } } })
    renderRoute(<LoginPage />, { path: '/login', state: { from: '/interviews' } })
    await signIn()
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/interviews'))
  })

  it('shows the server error without revealing which part was wrong', async () => {
    mockApi({ 'POST /auth/login': apiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.') })
    renderRoute(<LoginPage />, { path: '/login' })
    await signIn('nobody@example.test', 'wrong-pass-1')
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password.')
    expect(screen.queryByRole('button', { name: /verification link/i })).not.toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent('/login')
  })

  it('offers a new verification link for an unverified account', async () => {
    const fetchSpy = mockApi({
      'POST /auth/login': apiError(403, 'EMAIL_NOT_VERIFIED', 'Please verify your email address before signing in.'),
      'POST /auth/resend-verification': { status: 202, body: { status: 'sent' } },
    })
    renderRoute(<LoginPage />, { path: '/login' })
    const user = await signIn()

    expect(await screen.findByRole('alert')).toHaveTextContent('verify your email')
    await user.click(screen.getByRole('button', { name: 'Send a new verification link' }))

    expect(await screen.findByRole('button', { name: /Verification link sent/ })).toBeDisabled()
    expect(fetchSpy.mock.calls[1]![0]).toBe('/api/v1/auth/resend-verification')
    expect(requestBody(fetchSpy, 1)).toEqual({ email: 'casey@example.test' })
  })

  it('reports the link as sent even if the resend request fails (no account enumeration)', async () => {
    mockApi({
      'POST /auth/login': apiError(403, 'EMAIL_NOT_VERIFIED', 'Please verify your email address before signing in.'),
      'POST /auth/resend-verification': apiError(429, 'RATE_LIMITED', 'Too many requests.'),
    })
    renderRoute(<LoginPage />, { path: '/login' })
    const user = await signIn()
    await user.click(await screen.findByRole('button', { name: 'Send a new verification link' }))
    expect(await screen.findByRole('button', { name: /Verification link sent/ })).toBeInTheDocument()
  })

  it('toggles password visibility', async () => {
    renderRoute(<LoginPage />, { path: '/login' })
    const user = userEvent.setup()
    const password = screen.getByLabelText('Password')
    expect(password).toHaveAttribute('type', 'password')
    await user.click(screen.getByRole('button', { name: 'Show' }))
    expect(password).toHaveAttribute('type', 'text')
  })

  it('shows the RoundBridge wordmark linking home', () => {
    renderRoute(<LoginPage />, { path: '/login' })
    expect(screen.getByRole('link', { name: 'RoundBridge' })).toHaveAttribute('href', '/')
  })
})
