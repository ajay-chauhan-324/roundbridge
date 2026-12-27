/**
 * Returns a link target that is safe to put in `href`, or undefined.
 *
 * The server only accepts http(s) URLs for user-supplied links, but records created before
 * that validation existed may still hold other schemes. A `javascript:` or `data:` href runs
 * script in this origin when clicked, so every user- or third-party-supplied URL is passed
 * through here before rendering. Same-origin relative paths (`/meeting/...`) are allowed;
 * protocol-relative `//host` is not.
 */
export function safeHref(value: string | null | undefined): string | undefined {
  if (!value) return undefined
  const trimmed = value.trim()
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed
  try {
    const url = new URL(trimmed)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : undefined
  } catch {
    return undefined
  }
}
