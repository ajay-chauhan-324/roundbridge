import { describe, expect, it } from 'vitest'
import { safeHref } from './safeHref'

describe('safeHref', () => {
  it.each([
    ['https://example.com/jobs?id=1', 'https://example.com/jobs?id=1'],
    ['http://example.com', 'http://example.com/'],
    ['  https://example.com/path  ', 'https://example.com/path'],
    ['/meeting/abc123', '/meeting/abc123'],
  ])('allows %s', (input, expected) => {
    expect(safeHref(input)).toBe(expected)
  })

  it.each([
    'javascript:alert(1)',
    'JaVaScRiPt:alert(1)',
    '  javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:msgbox(1)',
    'file:///etc/passwd',
    '//evil.example/path',
    'not a url',
    '',
    null,
    undefined,
  ])('rejects %s', (input) => {
    expect(safeHref(input)).toBeUndefined()
  })
})
