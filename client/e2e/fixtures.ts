import { test as base, expect, type Page, type Route } from '@playwright/test'

export interface MockReply {
  status?: number
  body?: unknown
}

type Handler = MockReply | ((route: Route) => MockReply | Promise<MockReply>)

/** Synthetic user returned by the mocked API. */
export function makeUser(overrides: Record<string, unknown> = {}) {
  return {
    id: 'u_e2e_1',
    email: 'casey@example.test',
    emailVerified: true,
    name: 'Casey Candidate',
    timezone: 'UTC',
    accountType: 'candidate',
    companyId: null,
    phone: '',
    linkedIn: '',
    github: '',
    portfolioUrl: '',
    photoUrl: '',
    headline: '',
    about: '',
    location: '',
    skills: [],
    experienceLevel: null,
    experience: [],
    education: [],
    projects: [],
    ...overrides,
  }
}

export const unauthenticated: MockReply = { status: 401, body: { error: { code: 'UNAUTHENTICATED', message: 'Sign in required.' } } }

/**
 * Routes every /api/v1 request through `handlers` (keyed "METHOD /path"). Anything not listed
 * gets a 404 error body, which exercises the app's error states instead of reaching a server.
 * Socket.IO connections are refused. Records every API request for assertions.
 */
export async function mockApi(page: Page, handlers: Record<string, Handler>) {
  const requests: Array<{ method: string; path: string; body: unknown }> = []
  await page.route('**/socket.io/**', (route) => route.abort())
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname.replace(/^\/api\/v1/, '')
    const key = `${request.method()} ${path}`
    let body: unknown = null
    try {
      body = request.postDataJSON()
    } catch {
      body = request.postData()
    }
    requests.push({ method: request.method(), path, body })
    const handler = handlers[key]
    const reply = handler === undefined
      ? { status: 404, body: { error: { code: 'NOT_FOUND', message: 'Not found in e2e mock.' } } }
      : typeof handler === 'function' ? await handler(route) : handler
    await route.fulfill({ status: reply.status ?? 200, contentType: 'application/json', body: JSON.stringify(reply.body ?? {}) })
  })
  return requests
}

/** Fails the test on uncaught page errors (a crashed React tree shows up here). */
export const test = base.extend<{ pageErrors: Error[] }>({
  pageErrors: [
    async ({ page }, use) => {
      const errors: Error[] = []
      page.on('pageerror', (error) => errors.push(error))
      await use(errors)
      expect(errors, 'uncaught errors in the page').toEqual([])
    },
    { auto: true },
  ],
})

export { expect }
