import { describe, expect, it } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RegisterPage } from './RegisterPage'
import { apiError, makeUser, mockApi, renderRoute, requestBody } from '@/test/utils'

interface FormValues {
  name?: string
  company?: string
  email?: string
  password?: string
  confirm?: string
}

async function fillAndSubmit(values: FormValues, recruiter = false) {
  const user = userEvent.setup()
  if (recruiter) await user.click(screen.getByRole('radio', { name: "I'm a recruiter" }))
  await user.type(screen.getByLabelText('Full name'), values.name ?? 'Casey Candidate')
  if (recruiter && values.company) await user.type(screen.getByLabelText('Company name'), values.company)
  await user.type(screen.getByLabelText('Email'), values.email ?? 'casey@example.test')
  await user.type(screen.getByLabelText(/^Password/), values.password ?? 'secure-pass-1')
  await user.type(screen.getByLabelText('Confirm password'), values.confirm ?? values.password ?? 'secure-pass-1')
  await user.click(screen.getByRole('button', { name: 'Create account' }))
  return user
}

describe('RegisterPage', () => {
  it.each([
    [{ password: 'short1' }, 'at least 8 characters'],
    [{ password: 'lettersonly' }, 'one letter and one number'],
    [{ password: '12345678' }, 'one letter and one number'],
    [{ password: 'secure-pass-1', confirm: 'secure-pass-2' }, 'Passwords do not match.'],
  ])('validates %o before calling the server', async (values, message) => {
    const fetchSpy = mockApi({})
    renderRoute(<RegisterPage />, { path: '/register' })
    await fillAndSubmit(values)
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('requires a company name for recruiters', async () => {
    const fetchSpy = mockApi({})
    renderRoute(<RegisterPage />, { path: '/register' })
    await fillAndSubmit({}, true)
    expect(await screen.findByRole('alert')).toHaveTextContent('Company name is required')
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('asks the user to check their email when verification is required, and can resend', async () => {
    const fetchSpy = mockApi({
      'POST /auth/register': { status: 202, body: { status: 'verification_required', message: 'Check your email.' } },
      'POST /auth/resend-verification': { status: 202, body: { status: 'sent' } },
    })
    const { queryClient } = renderRoute(<RegisterPage />, { path: '/register' })
    const user = await fillAndSubmit({})

    expect(await screen.findByRole('heading', { name: 'Check your email' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('casey@example.test')
    expect(queryClient.getQueryData(['user-session'])).toBeUndefined()
    expect(screen.getByTestId('location')).toHaveTextContent('/register')

    await user.click(screen.getByRole('button', { name: 'Resend the link' }))
    expect(await screen.findByRole('button', { name: 'Link sent again' })).toBeDisabled()
    expect(requestBody(fetchSpy, 1)).toEqual({ email: 'casey@example.test' })
  })

  it('signs the user in directly when verification is optional', async () => {
    mockApi({ 'POST /auth/register': { status: 201, body: { user: makeUser({ emailVerified: false }) } } })
    renderRoute(<RegisterPage />, { path: '/register' })
    await fillAndSubmit({})
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/dashboard'))
  })

  it('registers a recruiter with their company', async () => {
    const fetchSpy = mockApi({
      'POST /auth/register': { status: 202, body: { status: 'verification_required', message: 'Check your email.' } },
    })
    renderRoute(<RegisterPage />, { path: '/register' })
    await fillAndSubmit({ name: 'Riley Recruiter', company: 'Acme Test Co', email: 'riley@example.test' }, true)
    await screen.findByRole('heading', { name: 'Check your email' })
    expect(requestBody(fetchSpy)).toMatchObject({
      name: 'Riley Recruiter',
      email: 'riley@example.test',
      accountType: 'recruiter',
      companyName: 'Acme Test Co',
      password: 'secure-pass-1',
    })
    expect(requestBody(fetchSpy)).toHaveProperty('timezone')
  })

  it('does not send a company name for candidates', async () => {
    const fetchSpy = mockApi({
      'POST /auth/register': { status: 202, body: { status: 'verification_required', message: 'Check your email.' } },
    })
    renderRoute(<RegisterPage />, { path: '/register' })
    await fillAndSubmit({})
    await screen.findByRole('heading', { name: 'Check your email' })
    expect(requestBody(fetchSpy)).toMatchObject({ accountType: 'candidate' })
    expect(requestBody(fetchSpy)).not.toHaveProperty('companyName')
  })

  it('shows server validation errors', async () => {
    mockApi({ 'POST /auth/register': apiError(400, 'VALIDATION_ERROR', 'Enter a valid email address.') })
    renderRoute(<RegisterPage />, { path: '/register' })
    await fillAndSubmit({ email: 'casey@example' })
    expect(await screen.findByRole('alert')).toHaveTextContent('Enter a valid email address.')
  })
})
