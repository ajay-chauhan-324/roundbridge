import { describe, expect, it } from 'vitest'
import { computeSkillOverlap } from './skillOverlap'

describe('computeSkillOverlap', () => {
  it('matches skills case-insensitively and keeps the job wording', () => {
    expect(computeSkillOverlap(['typescript', 'React'], ['TypeScript', 'react', 'Node.js'])).toEqual({
      pct: 67,
      matched: ['TypeScript', 'react'],
      missing: ['Node.js'],
    })
  })

  it('is 0% when the job lists no skills', () => {
    expect(computeSkillOverlap(['Go'], [])).toEqual({ pct: 0, matched: [], missing: [] })
  })
})
