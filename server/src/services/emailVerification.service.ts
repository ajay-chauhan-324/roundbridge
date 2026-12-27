import crypto from 'node:crypto'
import { UserModel, type UserDocument } from '../models/User.model.js'

const VERIFICATION_TOKEN_TTL_MS = 24 * 60 * 60 * 1000

function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex')
}

/** Issues a fresh single-use verification token (256 bits of randomness) and stores only its
 * SHA-256 hash — the same pattern as interview manage tokens. Any earlier token for the same
 * account stops working. Returns the raw token for the verification email. */
export async function issueEmailVerificationToken(userId: string): Promise<string> {
  const raw = crypto.randomBytes(32).toString('hex')
  await UserModel.updateOne(
    { _id: userId },
    {
      $set: {
        emailVerificationTokenHash: hashToken(raw),
        emailVerificationExpiresAt: new Date(Date.now() + VERIFICATION_TOKEN_TTL_MS),
      },
    },
  )
  return raw
}

/** Atomically consumes a verification token: marks the email verified and clears the token
 * in one update, so a token can never be used twice. Returns the verified account, or null
 * for an unknown, already-used or expired token. */
export async function consumeEmailVerificationToken(raw: string): Promise<UserDocument | null> {
  if (!/^[a-f0-9]{64}$/.test(raw)) return null
  return UserModel.findOneAndUpdate(
    {
      emailVerificationTokenHash: hashToken(raw),
      emailVerificationExpiresAt: { $gt: new Date() },
      deletedAt: null,
    },
    {
      $set: { emailVerifiedAt: new Date(), emailVerificationTokenHash: null, emailVerificationExpiresAt: null },
    },
    { new: true },
  )
}
