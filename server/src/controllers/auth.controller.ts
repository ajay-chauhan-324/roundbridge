import type { NextFunction, Request, Response } from 'express'
import bcrypt from 'bcryptjs'
import { UserModel, type UserDocument } from '../models/User.model.js'
import { CompanyModel } from '../models/Company.model.js'
import { env } from '../config/env.js'
import { AppError } from '../middleware/errorHandler.js'
import {
  sessionCookieOptions,
  signUserSession,
  USER_SESSION_COOKIE,
  USER_SESSION_DURATION_MS,
} from '../services/session.service.js'
import { createCompany } from '../services/company.service.js'
import {
  consumeEmailVerificationToken,
  issueEmailVerificationToken,
} from '../services/emailVerification.service.js'
import { deleteUserAccount } from '../services/accountDeletion.service.js'
import {
  sendEmailVerificationEmail,
  sendExistingAccountNoticeEmail,
} from '../services/notifications/accountNotifications.js'
import {
  changePasswordInputSchema,
  deleteAccountInputSchema,
  loginInputSchema,
  registerInputSchema,
  resendVerificationInputSchema,
  updateProfileInputSchema,
  verifyEmailInputSchema,
} from '../validators/auth.validators.js'

// A real bcrypt hash of a random string, computed once at startup. Compared against when a
// login email has no account, so "unknown email" and "wrong password" take the same time
// and cannot be told apart by response timing.
const DUMMY_PASSWORD_HASH = bcrypt.hashSync(`dummy-${Math.random()}`, 12)

const BCRYPT_COST = 12

function issueSession(res: Response, user: UserDocument) {
  res.cookie(USER_SESSION_COOKIE, signUserSession(user), {
    ...sessionCookieOptions(),
    maxAge: USER_SESSION_DURATION_MS,
  })
}

function toPublicUser(user: UserDocument) {
  return {
    id: user._id.toString(),
    email: user.email,
    emailVerified: Boolean(user.emailVerifiedAt),
    name: user.name,
    timezone: user.timezone,
    accountType: user.accountType,
    companyId: user.companyId ? user.companyId.toString() : null,
    phone: user.phone ?? '',
    linkedIn: user.linkedIn ?? '',
    github: user.github ?? '',
    portfolioUrl: user.portfolioUrl ?? '',
    photoUrl: user.photoKey ? '/api/v1/me/photo/file' : '',
    headline: user.headline ?? '',
    about: user.about ?? '',
    location: user.location ?? '',
    skills: user.skills ?? [],
    experienceLevel: user.experienceLevel ?? null,
    experience: user.experience ?? [],
    education: user.education ?? [],
    projects: user.projects ?? [],
  }
}

/** Email delivery is best-effort from the request's point of view: a transport failure is
 * logged but never changes the HTTP response (which would leak whether an account exists). */
function sendInBackground(task: Promise<void>, label: string) {
  task.catch((error: unknown) => console.error(`[auth] failed to send ${label} email:`, error))
}

const VERIFICATION_SENT_RESPONSE = {
  status: 'verification_required',
  message: 'Check your email for a link to verify your address and finish creating your account.',
} as const

async function createAccount(input: {
  name: string
  email: string
  password: string
  timezone: string
  accountType: 'candidate' | 'recruiter'
  companyName?: string
  requiresEmailVerification: boolean
}): Promise<UserDocument> {
  const passwordHash = await bcrypt.hash(input.password, BCRYPT_COST)
  const user = await UserModel.create({
    name: input.name,
    email: input.email,
    passwordHash,
    timezone: input.timezone,
    accountType: input.accountType,
    requiresEmailVerification: input.requiresEmailVerification,
  })
  if (input.accountType === 'recruiter') {
    const company = await createCompany(user._id.toString(), input.companyName!)
    user.companyId = company._id
    await user.save()
  }
  return user
}

/**
 * Registration.
 *
 * EMAIL_VERIFICATION=required (default): the response is identical whether or not the email
 * already has an account, so it cannot be used to enumerate users. A brand-new address gets
 * an unverified account plus a verification email; an address with a pending (never verified)
 * registration has that pending account replaced, so whoever actually controls the inbox can
 * always claim it; an address with an active account gets a "someone tried to register"
 * notice instead. No session is issued until the email is verified.
 *
 * EMAIL_VERIFICATION=optional: legacy behavior (immediate session, 409 on duplicates). The
 * account is still sent a verification email, and nothing is linked to it by email until
 * that is completed.
 */
export async function postRegister(req: Request, res: Response, next: NextFunction) {
  try {
    const input = registerInputSchema.parse(req.body)
    const existing = await UserModel.findOne({ email: input.email })

    if (env.EMAIL_VERIFICATION === 'optional') {
      if (existing) throw new AppError('EMAIL_IN_USE', 'An account with this email already exists.', 409)
      const user = await createAccount({ ...input, requiresEmailVerification: false })
      const rawToken = await issueEmailVerificationToken(user._id.toString())
      sendInBackground(sendEmailVerificationEmail(user.email, user.name, rawToken), 'verification')
      issueSession(res, user)
      res.status(201).json({ user: toPublicUser(user) })
      return
    }

    const isPendingRegistration = existing && existing.requiresEmailVerification && !existing.emailVerifiedAt
    if (existing && !isPendingRegistration) {
      sendInBackground(sendExistingAccountNoticeEmail(existing.email), 'existing-account notice')
      res.status(202).json(VERIFICATION_SENT_RESPONSE)
      return
    }

    if (isPendingRegistration) {
      // A pending account can never have signed in (login requires verification), so it
      // owns nothing but the company created alongside it.
      if (existing.companyId) await CompanyModel.deleteOne({ _id: existing.companyId, recruiterId: existing._id })
      await UserModel.deleteOne({ _id: existing._id })
    }

    const user = await createAccount({ ...input, requiresEmailVerification: true })
    const rawToken = await issueEmailVerificationToken(user._id.toString())
    sendInBackground(sendEmailVerificationEmail(user.email, user.name, rawToken), 'verification')
    res.status(202).json(VERIFICATION_SENT_RESPONSE)
  } catch (error) {
    next(error)
  }
}

export async function postLogin(req: Request, res: Response, next: NextFunction) {
  try {
    const { email, password } = loginInputSchema.parse(req.body)
    const user = await UserModel.findOne({ email })
    const passwordMatches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_PASSWORD_HASH)
    if (!user || !passwordMatches || user.deletedAt) {
      throw new AppError('INVALID_CREDENTIALS', 'Invalid email or password.', 401)
    }
    // Only revealed to someone who already knows the correct password.
    if (user.requiresEmailVerification && !user.emailVerifiedAt) {
      throw new AppError('EMAIL_NOT_VERIFIED', 'Please verify your email address before signing in.', 403)
    }
    issueSession(res, user)
    res.status(200).json({ user: toPublicUser(user) })
  } catch (error) {
    next(error)
  }
}

export function postLogout(_req: Request, res: Response) {
  res.clearCookie(USER_SESSION_COOKIE, sessionCookieOptions())
  res.status(200).json({ ok: true })
}

export async function postVerifyEmail(req: Request, res: Response, next: NextFunction) {
  try {
    const { token } = verifyEmailInputSchema.parse(req.body)
    const user = await consumeEmailVerificationToken(token)
    if (!user) {
      throw new AppError('INVALID_VERIFICATION_TOKEN', 'This verification link is invalid or has expired.', 400)
    }
    issueSession(res, user)
    res.status(200).json({ user: toPublicUser(user) })
  } catch (error) {
    next(error)
  }
}

/** Always 202 with the same body — never reveals whether the email has an account. */
export async function postResendVerification(req: Request, res: Response, next: NextFunction) {
  try {
    const { email } = resendVerificationInputSchema.parse(req.body)
    const user = await UserModel.findOne({ email })
    if (user && !user.emailVerifiedAt && !user.deletedAt) {
      const rawToken = await issueEmailVerificationToken(user._id.toString())
      sendInBackground(sendEmailVerificationEmail(user.email, user.name, rawToken), 'verification')
    }
    res.status(202).json({ status: 'verification_sent', message: 'If that address needs verifying, a new link is on its way.' })
  } catch (error) {
    next(error)
  }
}

/** For a signed-in account that predates verification (or lost its link). */
export async function postRequestMyVerification(req: Request, res: Response, next: NextFunction) {
  try {
    const user = req.authUser!
    if (user.emailVerifiedAt) {
      res.status(200).json({ status: 'already_verified' })
      return
    }
    const rawToken = await issueEmailVerificationToken(user._id.toString())
    sendInBackground(sendEmailVerificationEmail(user.email, user.name, rawToken), 'verification')
    res.status(202).json({ status: 'verification_sent' })
  } catch (error) {
    next(error)
  }
}

export async function getMe(req: Request, res: Response, next: NextFunction) {
  try {
    res.status(200).json({ user: toPublicUser(req.authUser!) })
  } catch (error) {
    next(error)
  }
}

export async function patchMe(req: Request, res: Response, next: NextFunction) {
  try {
    const updates = updateProfileInputSchema.parse(req.body)
    const user = req.authUser!
    Object.assign(user, updates)
    await user.save()
    res.status(200).json({ user: toPublicUser(user) })
  } catch (error) {
    next(error)
  }
}

/** Changing the password revokes every existing session (tokenVersion bump) and re-issues a
 * fresh one for the device that made the change. */
export async function postChangePassword(req: Request, res: Response, next: NextFunction) {
  try {
    const { currentPassword, newPassword } = changePasswordInputSchema.parse(req.body)
    const user = req.authUser!
    if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
      throw new AppError('INVALID_CREDENTIALS', 'Current password is incorrect.', 401)
    }
    user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_COST)
    user.tokenVersion = (user.tokenVersion ?? 0) + 1
    await user.save()
    issueSession(res, user)
    res.status(200).json({ ok: true })
  } catch (error) {
    next(error)
  }
}

/** Self-service account deletion. Requires the current password even with a valid session,
 * so a stolen session cookie alone cannot destroy an account. */
export async function deleteMe(req: Request, res: Response, next: NextFunction) {
  try {
    const { password } = deleteAccountInputSchema.parse(req.body)
    const user = req.authUser!
    if (!(await bcrypt.compare(password, user.passwordHash))) {
      throw new AppError('INVALID_CREDENTIALS', 'Password is incorrect.', 401)
    }
    const summary = await deleteUserAccount(user._id.toString())
    res.clearCookie(USER_SESSION_COOKIE, sessionCookieOptions())
    res.status(200).json({ ok: true, summary })
  } catch (error) {
    next(error)
  }
}
