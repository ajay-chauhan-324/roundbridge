import type { NextFunction, Request, Response } from 'express'
import { AppError } from './errorHandler.js'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

function originOf(value: string): string | null {
  try {
    return new URL(value).origin
  } catch {
    return null
  }
}

/**
 * CSRF defense for cookie-authenticated, state-changing requests.
 *
 * Production session cookies are `SameSite=None` (required for the split-origin Vercel +
 * Render deployment), so the browser attaches them to cross-site requests — including plain
 * HTML form posts that CORS does not block. This middleware verifies the request's source
 * with standard headers (OWASP "Verifying Origin With Standard Headers"):
 *
 *  - If `Origin` is present it must equal CLIENT_ORIGIN exactly (`null` is rejected).
 *  - Otherwise, if `Referer` is present, its origin must equal CLIENT_ORIGIN.
 *  - If neither is present the request did not come from a browser page that could carry a
 *    victim's cookies cross-site (modern browsers always send `Origin` on cross-site
 *    non-GET requests), so it is allowed — this keeps server-to-server clients and tests
 *    working.
 *
 * GET/HEAD/OPTIONS must never change state anywhere in this API, so they are exempt.
 */
export function createCsrfProtection(allowedOrigin: string) {
  const expected = originOf(allowedOrigin)
  return function csrfProtection(req: Request, _res: Response, next: NextFunction) {
    if (SAFE_METHODS.has(req.method)) {
      next()
      return
    }
    const origin = req.get('origin')
    if (origin !== undefined) {
      if (origin !== expected) {
        next(new AppError('CSRF_REJECTED', 'Request origin is not allowed.', 403))
        return
      }
      next()
      return
    }
    const referer = req.get('referer')
    if (referer !== undefined && originOf(referer) !== expected) {
      next(new AppError('CSRF_REJECTED', 'Request origin is not allowed.', 403))
      return
    }
    next()
  }
}
