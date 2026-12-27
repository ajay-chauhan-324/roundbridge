import { describe, expect, it } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AccountSecuritySection } from './AccountSecuritySection'
import { apiError, makeUser, mockApi, renderRoute, requestBody } from '@/test/utils'

describe('AccountSecuritySection', () => {
  it('shows a verified address without a resend button', () => {
    renderRoute(<AccountSecuritySection user={makeUser()} />, { path: '/settings' })
    expect(screen.getByText('casey@example.test is verified.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Send verification link' })).not.toBeInTheDocument()
  })

  it('lets an unverified user request a verification link', async () => {
    const fetchSpy = mockApi({ 'POST /auth/me/verification-email': { status: 202, body: { status: 'sent' } } })
    renderRoute(<AccountSecuritySection user={makeUser({ emailVerified: false })} />, { path: '/settings' })
    expect(screen.getByText('casey@example.test is not verified yet.')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Send verification link' }))

    expect(await screen.findByRole('button', { name: 'Link sent — check your email' })).toBeDisabled()
    expect(fetchSpy).toHaveBeenCalledTimes(1)
  })

  it('describes what deletion does for each account type', () => {
    renderRoute(<AccountSecuritySection user={makeUser({ accountType: 'recruiter' })} />, { path: '/settings' })
    expect(screen.getByText(/closes your jobs/)).toBeInTheDocument()
  })

  it('requires the password and typing DELETE before deletion is possible', async () => {
    const fetchSpy = mockApi({})
    renderRoute(<AccountSecuritySection user={makeUser()} />, { path: '/settings' })
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: 'Delete my account' }))
    const submit = screen.getByRole('button', { name: 'Permanently delete account' })
    expect(submit).toBeDisabled()

    await user.type(screen.getByLabelText('Current password'), 'secure-pass-1')
    expect(submit).toBeDisabled()
    await user.type(screen.getByLabelText('Type DELETE to confirm'), 'delete')
    expect(submit).toBeDisabled()
    await user.clear(screen.getByLabelText('Type DELETE to confirm'))
    await user.type(screen.getByLabelText('Type DELETE to confirm'), 'DELETE')
    expect(submit).toBeEnabled()
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('can be backed out of without sending anything', async () => {
    const fetchSpy = mockApi({})
    renderRoute(<AccountSecuritySection user={makeUser()} />, { path: '/settings' })
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Delete my account' }))
    await user.type(screen.getByLabelText('Current password'), 'secure-pass-1')
    await user.click(screen.getByRole('button', { name: 'Keep my account' }))
    expect(screen.queryByLabelText('Current password')).not.toBeInTheDocument()
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('shows a wrong-password error and keeps the user on the page', async () => {
    mockApi({ 'DELETE /auth/me': apiError(401, 'INVALID_CREDENTIALS', 'Your password is incorrect.') })
    renderRoute(<AccountSecuritySection user={makeUser()} />, { path: '/settings' })
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Delete my account' }))
    await user.type(screen.getByLabelText('Current password'), 'wrong-pass-1')
    await user.type(screen.getByLabelText('Type DELETE to confirm'), 'DELETE')
    await user.click(screen.getByRole('button', { name: 'Permanently delete account' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Your password is incorrect.')
    expect(screen.getByTestId('location')).toHaveTextContent('/settings')
  })

  it('deletes the account, clears cached data and returns home', async () => {
    const fetchSpy = mockApi({
      'DELETE /auth/me': {
        body: { ok: true, summary: { cancelledInterviews: 1, withdrawnApplications: 2, deletedResumes: 1, closedJobs: 0 } },
      },
    })
    const { queryClient } = renderRoute(<AccountSecuritySection user={makeUser()} />, { path: '/settings' })
    queryClient.setQueryData(['user-session'], { user: makeUser() })
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Delete my account' }))
    await user.type(screen.getByLabelText('Current password'), 'secure-pass-1')
    await user.type(screen.getByLabelText('Type DELETE to confirm'), 'DELETE')
    await user.click(screen.getByRole('button', { name: 'Permanently delete account' }))

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(/^\/$/))
    expect(requestBody(fetchSpy)).toEqual({ password: 'secure-pass-1' })
    expect(fetchSpy.mock.calls[0]![1]).toMatchObject({ method: 'DELETE', credentials: 'include' })
    expect(queryClient.getQueryData(['user-session'])).toBeUndefined()
  })
})
