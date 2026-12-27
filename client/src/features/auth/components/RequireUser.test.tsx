import { describe, expect, it } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import { RequireUser } from './RequireUser'
import { apiError, makeUser, mockApi, renderRoute } from '@/test/utils'

const page = (
  <RequireUser>
    <p>Candidate dashboard</p>
  </RequireUser>
)

describe('RequireUser', () => {
  it('sends signed-out visitors to sign in', async () => {
    mockApi({ 'GET /auth/me': apiError(401, 'UNAUTHENTICATED', 'Sign in required.') })
    renderRoute(page, { path: '/dashboard' })
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/login'))
    expect(screen.queryByText('Candidate dashboard')).not.toBeInTheDocument()
  })

  it('keeps recruiters out of candidate pages', async () => {
    mockApi({ 'GET /auth/me': { body: { user: makeUser({ accountType: 'recruiter' }) } } })
    renderRoute(page, { path: '/dashboard' })
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/recruiter/dashboard'))
  })

  it('renders the page for a signed-in candidate', async () => {
    mockApi({ 'GET /auth/me': { body: { user: makeUser() } } })
    renderRoute(page, { path: '/dashboard' })
    expect(await screen.findByText('Candidate dashboard')).toBeInTheDocument()
  })
})
