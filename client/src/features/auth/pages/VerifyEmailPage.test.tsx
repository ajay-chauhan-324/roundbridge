import { StrictMode } from 'react'
import { describe, expect, it } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import { VerifyEmailPage } from './VerifyEmailPage'
import { apiError, makeUser, mockApi, renderRoute, requestBody } from '@/test/utils'

describe('VerifyEmailPage', () => {
  it('rejects a link without a token without calling the server', async () => {
    const fetchSpy = mockApi({})
    renderRoute(<VerifyEmailPage />, { path: '/verify-email' })
    expect(await screen.findByRole('alert')).toHaveTextContent('This verification link is incomplete.')
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('submits the token from the link exactly once (even under StrictMode), signs in and opens the dashboard', async () => {
    const fetchSpy = mockApi({ 'POST /auth/verify-email': { body: { user: makeUser({ accountType: 'recruiter' }) } } })
    const { queryClient } = renderVerify('/verify-email?token=abc123')
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/recruiter/dashboard'))
    expect(fetchSpy).toHaveBeenCalledTimes(1)
    expect(requestBody(fetchSpy)).toEqual({ token: 'abc123' })
    expect(queryClient.getQueryData(['user-session'])).toMatchObject({ user: { accountType: 'recruiter' } })
  })

  it('explains an invalid or expired link and points to sign-in', async () => {
    mockApi({ 'POST /auth/verify-email': apiError(400, 'INVALID_TOKEN', 'This verification link is invalid or has expired.') })
    renderVerify('/verify-email?token=expired')
    expect(await screen.findByRole('alert')).toHaveTextContent('invalid or has expired')
    expect(screen.getByRole('link', { name: 'sign-in page' })).toHaveAttribute('href', '/login')
  })
})

function renderVerify(entry: string) {
  const [pathname, search] = entry.split('?')
  return renderRoute(
    <StrictMode>
      <VerifyEmailPage />
    </StrictMode>,
    { path: pathname, initialEntry: pathname, search: `?${search}` },
  )
}
