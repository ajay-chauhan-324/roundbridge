import type { NextFunction, Request, Response } from 'express'
import { AppError } from './errorHandler.js'
import type { UserDocument } from '../models/User.model.js'
import {
  resolveUserSession,
  USER_SESSION_COOKIE,
  USER_SESSION_DURATION_MS,
} from '../services/session.service.js'

// Re-exported so existing imports keep working; the values live in session.service.ts.
export { USER_SESSION_COOKIE, USER_SESSION_DURATION_MS }

export interface UserAuthPayload {
  role: 'user'
  userId: string
  email: string
  /** True only once the account holder has proven control of `email`. */
  emailVerified: boolean
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: UserAuthPayload
    /** The live account document loaded during authentication — reused by role middleware
     * (candidateAuth/recruiterAuth) so each request performs one user lookup, not two. */
    authUser?: UserDocument
  }
}

function attach(req: Request, user: UserDocument) {
  req.authUser = user
  req.user = {
    role: 'user',
    userId: user._id.toString(),
    email: user.email,
    emailVerified: Boolean(user.emailVerifiedAt),
  }
}

/** The email that may be used to link records to this user BY EMAIL, or null when the
 * address is unverified. Every email-based ownership check must go through this. */
export function verifiedEmailOf(user: Pick<UserAuthPayload, 'email' | 'emailVerified'>): string | null {
  return user.emailVerified ? user.email : null
}

/**
 * Authenticates the self-service session. The JWT is only a pointer: the account is
 * re-loaded from the database on every request, the token's version must match the
 * account's current tokenVersion (so password changes revoke old sessions), and deleted
 * accounts are rejected.
 */
export function requireUserAuth(req: Request, _res: Response, next: NextFunction) {
  const token = req.cookies?.[USER_SESSION_COOKIE] as string | undefined
  if (!token) {
    next(new AppError('UNAUTHORIZED', 'Sign in required.', 401))
    return
  }
  resolveUserSession(token)
    .then((user) => {
      if (!user) {
        next(new AppError('UNAUTHORIZED', 'Invalid or expired session.', 401))
        return
      }
      attach(req, user)
      next()
    })
    .catch(next)
}

/** Non-throwing variant for routes that behave differently when signed in vs anonymous. */
export function attachUserIfPresent(req: Request, _res: Response, next: NextFunction) {
  const token = req.cookies?.[USER_SESSION_COOKIE] as string | undefined
  if (!token) {
    next()
    return
  }
  resolveUserSession(token)
    .then((user) => {
      if (user) attach(req, user)
      next()
    })
    .catch(next)
}
