import type { NextFunction, Request, Response } from 'express'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { AdminUserModel } from '../../models/AdminUser.model.js'
import { AppError } from '../../middleware/errorHandler.js'
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_SESSION_DURATION_MS,
  sessionCookieOptions,
  signAdminSession,
} from '../../services/session.service.js'

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(1),
})

// See auth.controller.ts: equalizes timing between "no such admin" and "wrong password".
const DUMMY_PASSWORD_HASH = bcrypt.hashSync(`dummy-${Math.random()}`, 12)

export async function postLogin(req: Request, res: Response, next: NextFunction) {
  try {
    const { email, password } = loginSchema.parse(req.body)

    const admin = await AdminUserModel.findOne({ email })
    const passwordMatches = await bcrypt.compare(password, admin?.passwordHash ?? DUMMY_PASSWORD_HASH)
    // Same error for "no such admin" and "wrong password" — don't reveal which.
    if (!admin || !passwordMatches) {
      throw new AppError('INVALID_CREDENTIALS', 'Invalid email or password.', 401)
    }

    res.cookie(ADMIN_SESSION_COOKIE, signAdminSession(admin), {
      ...sessionCookieOptions(),
      maxAge: ADMIN_SESSION_DURATION_MS,
    })
    res.status(200).json({ admin: { email: admin.email } })
  } catch (error) {
    next(error)
  }
}

export function postLogout(_req: Request, res: Response) {
  res.clearCookie(ADMIN_SESSION_COOKIE, sessionCookieOptions())
  res.status(200).json({ ok: true })
}

export function getMe(req: Request, res: Response) {
  res.status(200).json({ admin: req.admin })
}
