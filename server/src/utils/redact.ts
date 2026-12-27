/**
 * Log-safety helpers. Request paths can carry bearer secrets (guest manage tokens and email
 * verification tokens are path/query values) and query strings can carry personal data
 * (search terms, emails). Logs are often shipped to third-party platforms, so neither may
 * be written verbatim.
 */

// Hex tokens of 32+ chars (manage tokens are 64 hex chars; meeting ids are 32).
const LONG_HEX_SEGMENT = /\/[a-f0-9]{32,}(?=\/|$)/gi

/** Path only (query string dropped), with long opaque token segments replaced. */
export function redactUrlForLog(originalUrl: string): string {
  const path = originalUrl.split('?')[0] ?? ''
  return path.replace(LONG_HEX_SEGMENT, '/[redacted]')
}

/** `jane.doe@example.com` → `j***@example.com`. */
export function maskEmail(email: string): string {
  const at = email.indexOf('@')
  if (at <= 0) return '[redacted]'
  return `${email[0]}***${email.slice(at)}`
}
