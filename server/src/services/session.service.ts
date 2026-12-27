import jwt from 'jsonwebtoken'
import { isValidObjectId } from 'mongoose'
import type { CookieOptions } from 'express'
import { env } from '../config/env.js'
import { UserModel, type UserDocument } from '../models/User.model.js'
import { AdminUserModel, type AdminUserDocument } from '../models/AdminUser.model.js'

/**
 * Single source of truth for session tokens. Both auth systems (self-service users and
 * CLI-created admins) share one JWT_SECRET, so every token is bound to its system by THREE
 * independent checks — a JWT `aud` claim, a `role` claim, and a fresh database lookup of the
 * matching account — and none of them alone is trusted. A token minted for one system can
 * never authenticate against the other.
 *
 * `tv` (token version) makes sessions server-side revocable: it must equal the account's
 * current `tokenVersion`, which is incremented on password change and account deletion.
 * Tokens issued before this field existed carry no `tv` and are treated as version 0, so
 * existing user sessions keep working until the account's version is first bumped.
 */

export const USER_SESSION_COOKIE = 'user_session'
export const ADMIN_SESSION_COOKIE = 'admin_session'
export const USER_SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000
export const ADMIN_SESSION_DURATION_MS = 12 * 60 * 60 * 1000

const USER_AUDIENCE = 'roundbridge:user'
const ADMIN_AUDIENCE = 'roundbridge:admin'

interface UserTokenClaims {
  role: 'user'
  userId: string
  email: string
  tv?: number
}

interface AdminTokenClaims {
  role: 'admin'
  adminId: string
  email: string
  tv?: number
}

/**
 * Cookie attributes shared by set AND clear. Browsers only delete a cookie when the clearing
 * Set-Cookie carries matching attributes — in a split-origin production deployment
 * (SameSite=None; Secure), a bare clearCookie() is silently ignored and logout fails.
 */
export function sessionCookieOptions(): CookieOptions {
  const production = env.NODE_ENV === 'production'
  return {
    httpOnly: true,
    secure: production,
    sameSite: production ? 'none' : 'lax',
    path: '/',
  }
}

export function signUserSession(user: Pick<UserDocument, '_id' | 'email' | 'tokenVersion'>): string {
  const claims: UserTokenClaims = {
    role: 'user',
    userId: user._id.toString(),
    email: user.email,
    tv: user.tokenVersion ?? 0,
  }
  return jwt.sign(claims, env.JWT_SECRET, { expiresIn: '7d', audience: USER_AUDIENCE })
}

export function signAdminSession(admin: Pick<AdminUserDocument, '_id' | 'email' | 'tokenVersion'>): string {
  const claims: AdminTokenClaims = {
    role: 'admin',
    adminId: admin._id.toString(),
    email: admin.email,
    tv: admin.tokenVersion ?? 0,
  }
  return jwt.sign(claims, env.JWT_SECRET, { expiresIn: '12h', audience: ADMIN_AUDIENCE })
}

function verifyClaims(token: string, audience: string): Record<string, unknown> | null {
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET, { audience, algorithms: ['HS256'] })
    return typeof decoded === 'object' && decoded !== null ? (decoded as Record<string, unknown>) : null
  } catch {
    return null
  }
}

/** Legacy user tokens (issued before audiences existed) carried `role: 'user'` and no `aud`.
 * They are still accepted for the USER system only — never for admin — so deploying this
 * change does not sign every candidate and recruiter out. They expire naturally within 7 days. */
function verifyLegacyUserClaims(token: string): Record<string, unknown> | null {
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] })
    if (typeof decoded !== 'object' || decoded === null) return null
    if ('aud' in decoded) return null
    return decoded as Record<string, unknown>
  } catch {
    return null
  }
}

/** Resolves a user session token to its live account, or null. Used by HTTP middleware and
 * the Socket.IO meeting namespace alike, so both transports apply identical rules. */
export async function resolveUserSession(token: string | undefined): Promise<UserDocument | null> {
  if (!token) return null
  const claims = verifyClaims(token, USER_AUDIENCE) ?? verifyLegacyUserClaims(token)
  if (!claims || claims.role !== 'user' || typeof claims.userId !== 'string' || !isValidObjectId(claims.userId)) return null
  const user = await UserModel.findById(claims.userId)
  if (!user || user.deletedAt) return null
  const tokenVersion = typeof claims.tv === 'number' ? claims.tv : 0
  if (tokenVersion !== (user.tokenVersion ?? 0)) return null
  return user
}

/** Resolves an admin session token to its live admin account, or null. Requires the admin
 * audience AND `role: 'admin'` AND an existing AdminUser — a user token fails all three. */
export async function resolveAdminSession(token: string | undefined): Promise<AdminUserDocument | null> {
  if (!token) return null
  const claims = verifyClaims(token, ADMIN_AUDIENCE)
  if (!claims || claims.role !== 'admin' || typeof claims.adminId !== 'string' || !isValidObjectId(claims.adminId)) return null
  const admin = await AdminUserModel.findById(claims.adminId)
  if (!admin) return null
  const tokenVersion = typeof claims.tv === 'number' ? claims.tv : 0
  if (tokenVersion !== (admin.tokenVersion ?? 0)) return null
  return admin
}
