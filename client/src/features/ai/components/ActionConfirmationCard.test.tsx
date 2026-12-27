import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ActionConfirmationCard } from './ActionConfirmationCard'
import { apiError, mockApi } from '@/test/utils'

const action = {
  type: 'confirmation_required' as const,
  actionId: 'act_test_1',
  toolName: 'book_interview',
  summary: 'Book your Technical round on Tue 7 Jan, 10:00–10:30 (UTC).',
  expiresAt: '2030-01-07T09:00:00.000Z',
}

describe('ActionConfirmationCard', () => {
  it('shows the proposal and does nothing until the user decides', () => {
    const fetchSpy = mockApi({})
    render(<ActionConfirmationCard action={action} scope="my" onResolved={vi.fn()} />)
    expect(screen.getByRole('group', { name: 'Confirm action' })).toHaveTextContent('Needs your confirmation')
    expect(screen.getByText(action.summary)).toBeInTheDocument()
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('executes the action only on Confirm, for the right scope and action', async () => {
    const result = { reply: 'Booked.', actions: [], succeeded: true }
    const fetchSpy = mockApi({ 'POST /my/ai/actions/act_test_1/confirm': { body: result } })
    const onResolved = vi.fn()
    render(<ActionConfirmationCard action={action} scope="my" onResolved={onResolved} />)

    await userEvent.click(screen.getByRole('button', { name: 'Confirm' }))

    expect(await screen.findByText('Confirmed.')).toBeInTheDocument()
    expect(onResolved).toHaveBeenCalledExactlyOnceWith(result)
    expect(fetchSpy).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('button', { name: 'Confirm' })).not.toBeInTheDocument()
  })

  it('uses the recruiter endpoint in the recruiter assistant', async () => {
    const fetchSpy = mockApi({ 'POST /recruiter/ai/actions/act_test_1/confirm': { body: { reply: 'Done.', actions: [], succeeded: true } } })
    render(<ActionConfirmationCard action={action} scope="recruiter" onResolved={vi.fn()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Confirm' }))
    await screen.findByText('Confirmed.')
    expect(fetchSpy.mock.calls[0]![0]).toBe('/api/v1/recruiter/ai/actions/act_test_1/confirm')
  })

  it('disables both buttons while confirming so the action cannot be sent twice', async () => {
    let finish: (value: { body: unknown }) => void = () => undefined
    mockApi({ 'POST /my/ai/actions/act_test_1/confirm': () => new Promise((resolve) => (finish = resolve)) })
    render(<ActionConfirmationCard action={action} scope="my" onResolved={vi.fn()} />)

    await userEvent.click(screen.getByRole('button', { name: 'Confirm' }))
    expect(screen.getByRole('button', { name: 'Confirming…' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled()

    finish({ body: { reply: 'Booked.', actions: [], succeeded: true } })
    expect(await screen.findByText('Confirmed.')).toBeInTheDocument()
  })

  it('keeps the proposal open and explains why when confirmation fails', async () => {
    mockApi({ 'POST /my/ai/actions/act_test_1/confirm': apiError(410, 'ACTION_EXPIRED', 'This proposal has expired. Ask the assistant again.') })
    const onResolved = vi.fn()
    render(<ActionConfirmationCard action={action} scope="my" onResolved={onResolved} />)

    await userEvent.click(screen.getByRole('button', { name: 'Confirm' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('This proposal has expired.')
    expect(screen.getByRole('button', { name: 'Confirm' })).toBeEnabled()
    expect(onResolved).not.toHaveBeenCalled()
  })

  it('declines without executing anything', async () => {
    const fetchSpy = mockApi({ 'POST /my/ai/actions/act_test_1/decline': { body: { ok: true } } })
    const onResolved = vi.fn()
    render(<ActionConfirmationCard action={action} scope="my" onResolved={onResolved} />)

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(await screen.findByText('Cancelled — nothing was changed.')).toBeInTheDocument()
    expect(onResolved).toHaveBeenCalledExactlyOnceWith(null)
    expect(fetchSpy.mock.calls.map(([url]) => url)).toEqual(['/api/v1/my/ai/actions/act_test_1/decline'])
  })

  it('still closes the proposal if the decline request fails (it expires on its own)', async () => {
    mockApi({ 'POST /my/ai/actions/act_test_1/decline': apiError(500, 'INTERNAL', 'Oops') })
    const onResolved = vi.fn()
    render(<ActionConfirmationCard action={action} scope="my" onResolved={onResolved} />)
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(await screen.findByText('Cancelled — nothing was changed.')).toBeInTheDocument()
    expect(onResolved).toHaveBeenCalledWith(null)
  })
})
