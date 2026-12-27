import assert from 'node:assert/strict'
import { UserModel } from '../models/User.model.js'
import { issueEmailVerificationToken } from '../services/emailVerification.service.js'

/** Shared helpers for HTTP-level tests. All data they create is synthetic. */

export function extractCookie(response: Response): string {
  const setCookie = response.headers.get('set-cookie')
  assert.ok(setCookie, 'expected a Set-Cookie header')
  return setCookie.split(';')[0] ?? ''
}

export interface RegisterInput {
  name: string
  email: string
  password: string
  timezone: string
  accountType?: 'candidate' | 'recruiter'
  companyName?: string
}

export async function registerAccount(baseUrl: string, input: RegisterInput): Promise<Response> {
  return fetch(`${baseUrl}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
}

/**
 * Registers an account and completes email verification through the real
 * POST /auth/verify-email endpoint, returning the resulting session cookie. The raw token is
 * minted with the same service the registration flow uses — tests cannot read the emailed
 * token, because only its hash is stored.
 */
export async function registerVerifiedAccount(baseUrl: string, input: RegisterInput): Promise<string> {
  const registerResponse = await registerAccount(baseUrl, input)
  assert.equal(registerResponse.status, 202, 'registration should respond 202 (verification required)')

  const user = await UserModel.findOne({ email: input.email.toLowerCase() })
  assert.ok(user, 'registration should have created the account')
  const rawToken = await issueEmailVerificationToken(user._id.toString())

  const verifyResponse = await fetch(`${baseUrl}/api/v1/auth/verify-email`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: rawToken }),
  })
  assert.equal(verifyResponse.status, 200, 'verification should succeed')
  return extractCookie(verifyResponse)
}
