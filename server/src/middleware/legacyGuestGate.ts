import type { NextFunction, Request, Response } from 'express'
import { AppError } from './errorHandler.js'

/**
 * Gate for the legacy anonymous entry points (POST /api/v1/interviews and the guest AI chat).
 * The recruitment platform has no UI that calls them, and while enabled they let anonymous
 * callers trigger outbound email and consume AI provider quota. Disabled unless
 * LEGACY_GUEST_BOOKING_ENABLED=true. Responds 404 so a disabled endpoint is
 * indistinguishable from a missing one.
 */
export function createLegacyGuestGate(enabled: boolean) {
  return function legacyGuestGate(_req: Request, _res: Response, next: NextFunction) {
    if (!enabled) {
      next(new AppError('NOT_FOUND', 'Not found.', 404))
      return
    }
    next()
  }
}
