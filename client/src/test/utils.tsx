import type { ReactElement } from 'react'
import { render } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { vi } from 'vitest'
import type { AuthUser } from '@/features/auth/api/authApi'

export interface MockResponse {
  status?: number
  body?: unknown
}

type Handler = MockResponse | ((init: RequestInit | undefined, url: string) => MockResponse | Promise<MockResponse>)

/**
 * Replaces `fetch` with a router keyed by "METHOD /path" (path relative to /api/v1, without
 * the query string). Unknown requests fail loudly so a test never silently hits the network.
 */
export function mockApi(routes: Record<string, Handler>) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    const method = (init?.method ?? 'GET').toUpperCase()
    const path = url.replace(/^.*\/api\/v1/, '').split('?')[0]
    const handler = routes[`${method} ${path}`]
    if (!handler) throw new Error(`Unexpected request in test: ${method} ${path}`)
    const result = typeof handler === 'function' ? await handler(init, url) : handler
    return new Response(result.body === undefined ? null : JSON.stringify(result.body), {
      status: result.status ?? 200,
      headers: { 'Content-Type': 'application/json' },
    })
  })
}

/** The JSON body of the n-th call to the mocked fetch. */
export function requestBody(spy: ReturnType<typeof mockApi>, index = 0): unknown {
  const init = spy.mock.calls[index]?.[1]
  return typeof init?.body === 'string' ? JSON.parse(init.body) : init?.body
}

export function apiError(status: number, code: string, message: string): MockResponse {
  return { status, body: { error: { code, message } } }
}

function LocationProbe() {
  const location = useLocation()
  return <div data-testid="location">{location.pathname}</div>
}

/** Renders `element` at `path` inside a fresh QueryClient and an in-memory router. Other
 * routes render a placeholder, and the current pathname is exposed as `data-testid=location`. */
export function renderRoute(
  element: ReactElement,
  { path = '/', initialEntry, search = '', state }: { path?: string; initialEntry?: string; search?: string; state?: unknown } = {},
) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  const utils = render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[{ pathname: initialEntry ?? path, search, state }]}>
        <Routes>
          <Route path={path} element={element} />
          <Route path="*" element={<p>Other page</p>} />
        </Routes>
        <LocationProbe />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return { ...utils, queryClient }
}

export function makeUser(overrides: Partial<AuthUser> = {}): AuthUser {
  return {
    id: 'u_test_1',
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
