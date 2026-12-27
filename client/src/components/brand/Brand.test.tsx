import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { BrandMark, Wordmark } from './Brand'
import { BRAND_DESCRIPTION, BRAND_NAME, BRAND_TAGLINE } from '@/lib/brand'

describe('brand', () => {
  it('uses the RoundBridge name, tagline and description', () => {
    expect(BRAND_NAME).toBe('RoundBridge')
    expect(BRAND_TAGLINE).toBe('Connecting talent to opportunity.')
    expect(BRAND_DESCRIPTION).toBe('AI-Powered Open-Source Recruitment & Interview Platform')
  })

  it('renders the wordmark with an optional area label', () => {
    render(<Wordmark suffix="Recruiter" />)
    expect(screen.getByText('RoundBridge')).toBeInTheDocument()
    expect(screen.getByText('· Recruiter')).toBeInTheDocument()
    expect(document.body).not.toHaveTextContent(/ledger/i)
  })

  it('keeps the mark decorative and theme-driven', () => {
    const { container } = render(<BrandMark size={32} />)
    const svg = container.querySelector('svg')!
    expect(svg).toHaveAttribute('aria-hidden', 'true')
    expect(svg).toHaveAttribute('width', '32')
    expect(container.querySelector('rect')).toHaveAttribute('fill', 'var(--color-amber-600)')
  })
})
