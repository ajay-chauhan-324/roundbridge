import type { NextFunction, Request, Response } from 'express'
import { AppError } from './errorHandler.js'
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_SESSION_DURATION_MS,
  resolveAdminSession,
} from '../services/session.service.js'

export { ADMIN_SESSION_COOKIE, ADMIN_SESSION_DURATION_MS }

export interface AdminAuthPayload {
  adminId: string
  email: string
}

declare module 'express-serve-static-core' {
  interface Request {
    admin?: AdminAuthPayload
  }
}

/**
 * Authorization belongs to backend code — every admin-only route uses this. A valid
 * signature is NOT sufficient: the token must carry the admin audience and `role: 'admin'`,
 * and must resolve to an existing AdminUser whose tokenVersion matches (see
 * session.service.ts). A self-service user's token fails every one of those checks, even
 * though both systems share JWT_SECRET.
 */
export function requireAdminAuth(req: Request, _res: Response, next: NextFunction) {
  const token = req.cookies?.[ADMIN_SESSION_COOKIE] as string | undefined
  if (!token) {
    next(new AppError('UNAUTHORIZED', 'Admin authentication required.', 401))
    return
  }
  resolveAdminSession(token)
    .then((admin) => {
      if (!admin) {
        next(new AppError('UNAUTHORIZED', 'Invalid or expired session.', 401))
        return
      }
      req.admin = { adminId: admin._id.toString(), email: admin.email }
      next()
    })
    .catch(next)
}
