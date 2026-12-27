import { describe, expect, it, vi } from 'vitest'
import { ApiConflictError, ApiError, ApiRateLimitedError, apiGet, apiPost } from './apiClient'
import { apiError, mockApi } from '@/test/utils'

describe('apiClient', () => {
  it('sends credentials and JSON to /api/v1 and returns the parsed body', async () => {
    const fetchSpy = mockApi({ 'POST /jobs/1/applications': { status: 201, body: { ok: true } } })
    await expect(apiPost('/jobs/1/applications', { note: 'hi' })).resolves.toEqual({ ok: true })
    const [url, init] = fetchSpy.mock.calls[0]!
    expect(url).toBe('/api/v1/jobs/1/applications')
    expect(init).toMatchObject({ method: 'POST', credentials: 'include', body: '{"note":"hi"}' })
    expect(init?.headers).toEqual({ 'Content-Type': 'application/json' })
  })

  it('encodes query parameters on GET', async () => {
    const fetchSpy = mockApi({ 'GET /jobs': { body: { jobs: [] } } })
    await apiGet('/jobs', { q: 'react & node' })
    expect(fetchSpy.mock.calls[0]![0]).toBe('/api/v1/jobs?q=react+%26+node')
  })

  it('never sets Content-Type for uploads so the browser adds the multipart boundary', async () => {
    const fetchSpy = mockApi({ 'POST /me/photo': { body: { ok: true } } })
    const form = new FormData()
    form.append('photo', new Blob(['x']), 'a.png')
    await apiPost('/me/photo', form)
    const init = fetchSpy.mock.calls[0]![1]!
    expect(init.headers).toBeUndefined()
    expect(init.body).toBe(form)
  })

  it('maps error bodies to ApiError with status and code', async () => {
    mockApi({ 'POST /auth/login': apiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.') })
    const error = await apiPost('/auth/login', {}).catch((err: unknown) => err)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 401, code: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' })
  })

  it('falls back to a generic message when the error body is not JSON', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('<html>Bad gateway</html>', { status: 502 }))
    await expect(apiGet('/health')).rejects.toMatchObject({ status: 502, message: 'Request failed with status 502' })
  })

  it('exposes alternative slots on a booking conflict', async () => {
    const alternatives = [{ start: '2030-01-07T10:00:00.000Z', end: '2030-01-07T10:30:00.000Z' }]
    mockApi({ 'POST /my/interviews': { status: 409, body: { error: { code: 'SLOT_CONFLICT', message: 'Taken.' }, alternatives } } })
    const error = await apiPost('/my/interviews', {}).catch((err: unknown) => err)
    expect(error).toBeInstanceOf(ApiConflictError)
    expect((error as ApiConflictError).alternatives).toEqual(alternatives)
  })

  it('exposes the reset time when the AI quota is exhausted', async () => {
    mockApi({
      'POST /my/ai/chat': { status: 503, body: { error: { code: 'AI_RATE_LIMITED', message: 'Busy.', resetAt: '2030-01-01T00:00:00.000Z' } } },
    })
    const error = await apiPost('/my/ai/chat', {}).catch((err: unknown) => err)
    expect(error).toBeInstanceOf(ApiRateLimitedError)
    expect((error as ApiRateLimitedError).resetAt).toBe('2030-01-01T00:00:00.000Z')
  })

  it('turns a request that exceeds its timeout into a TIMEOUT error', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(
      (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')))
        }),
    )
    await expect(apiPost('/my/ai/chat', { message: 'hi' }, 20)).rejects.toMatchObject({ code: 'TIMEOUT', status: 0 })
  })
})
