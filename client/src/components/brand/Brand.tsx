import { BRAND_NAME } from '@/lib/brand'

interface BrandMarkProps {
  /** Rendered size in pixels (the mark is square). */
  size?: number
  className?: string
}

/**
 * The RoundBridge mark: a bridge (arch over a deck) joining two round nodes — talent and opportunity — on the
 * accent tile. Colors come from the design tokens, so it follows light and dark themes.
 * Decorative by default; the adjacent wordmark carries the accessible name.
 */
export function BrandMark({ size = 20, className = '' }: BrandMarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false" className={`shrink-0 ${className}`}>
      <rect width="32" height="32" rx="8" fill="var(--color-amber-600)" />
      <path
        d="M8.5 21.5C10 9 22 9 23.5 21.5"
        fill="none"
        stroke="var(--color-paper-50)"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path d="M8.5 21.5H23.5" stroke="var(--color-paper-50)" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="8.5" cy="21.5" r="3.25" fill="var(--color-paper-50)" />
      <circle cx="23.5" cy="21.5" r="3.25" fill="var(--color-paper-50)" />
    </svg>
  )
}

interface WordmarkProps {
  /** Optional area label shown after the name, e.g. "Recruiter" or "Admin". */
  suffix?: string
  markSize?: number
}

/** Mark + name, in the same mono type the app header has always used. */
export function Wordmark({ suffix, markSize = 20 }: WordmarkProps) {
  return (
    <span className="inline-flex items-center gap-2 font-mono text-sm font-medium tracking-wide text-ink-900">
      <BrandMark size={markSize} />
      <span>
        {BRAND_NAME}
        {suffix && <span className="text-ink-500"> · {suffix}</span>}
      </span>
    </span>
  )
}
