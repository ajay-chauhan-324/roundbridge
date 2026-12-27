import { z } from 'zod'

/**
 * An absolute http(s) URL. Zod's plain `z.url()` accepts ANY scheme — including
 * `javascript:` and `data:` — and these values are rendered as clickable links (`<a href>`)
 * for other users (recruiters see candidate profile links, candidates see company links),
 * so an unrestricted scheme is a stored-XSS vector. Every user-supplied link must use this.
 */
export const httpUrlSchema = z
  .string()
  .trim()
  .max(500)
  .pipe(z.url({ protocol: /^https?$/, error: 'Must be a valid http(s) URL.' }))

/** Optional link field that also accepts '' (the client's "cleared" value). */
export const optionalHttpUrlSchema = httpUrlSchema.optional().or(z.literal(''))
