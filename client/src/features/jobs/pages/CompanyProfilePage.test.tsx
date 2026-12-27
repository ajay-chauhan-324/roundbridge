import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { CompanyProfilePage } from './CompanyProfilePage'
import { apiError, mockApi, renderRoute } from '@/test/utils'
import type { PublicCompany } from '@/features/jobs/api/jobsApi'

function company(overrides: Partial<PublicCompany>): PublicCompany {
  return {
    id: 'c_test_1',
    name: 'Acme Test Co',
    logoUrl: '',
    website: '',
    description: 'We build test fixtures.',
    industry: 'Software',
    size: '11-50',
    location: 'Remote',
    linkedIn: '',
    foundedYear: 2020,
    benefits: [],
    culture: '',
    techStack: [],
    ...overrides,
  }
}

function renderCompany(data: PublicCompany) {
  mockApi({
    'GET /companies/c_test_1': { body: { company: data, jobs: [] } },
    'GET /auth/me': apiError(401, 'UNAUTHENTICATED', 'Sign in required.'),
  })
  renderRoute(<CompanyProfilePage />, { path: '/companies/:id', initialEntry: '/companies/c_test_1' })
}

describe('CompanyProfilePage links', () => {
  it('renders safe http(s) links', async () => {
    renderCompany(company({ website: 'https://acme.example', linkedIn: 'https://www.linkedin.com/company/acme-test' }))
    expect(await screen.findByRole('link', { name: 'Website' })).toHaveAttribute('href', 'https://acme.example/')
    expect(screen.getByRole('link', { name: 'LinkedIn' })).toHaveAttribute('href', 'https://www.linkedin.com/company/acme-test')
  })

  it('never renders a script URL stored before link validation existed', async () => {
    renderCompany(company({ website: 'javascript:alert(document.cookie)', linkedIn: 'data:text/html,<b>x</b>' }))
    await screen.findByRole('heading', { name: 'Acme Test Co' })
    for (const anchor of document.querySelectorAll('a')) {
      expect(anchor.getAttribute('href') ?? '').not.toMatch(/^(javascript|data):/i)
    }
  })
})
