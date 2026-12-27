# Authentication and sessions

RoundBridge has two account systems that never share a cookie or a token audience.

| System | Accounts | Cookie | Lifetime | Provisioning |
|---|---|---|---|---|
| Self-service | Candidates and recruiters (`User`, distinguished by `accountType`) | `user_session` | 7 days | Registration with email verification |
| Legacy admin | `AdminUser` | `admin_session` | 12 hours | CLI: `npm run admin:create -- admin@example.com` |

Guest manage links (`/manage/:token`) are a third, cookie-less mechanism: a 256-bit random
token emailed to the person who booked, stored only as a SHA-256 hash.

## Session tokens

Implemented in `server/src/services/session.service.ts`.

- JWT signed with `JWT_SECRET`, algorithm pinned to HS256.
- Claims: `role` (`user` | `admin`), the account id, `email`, `tv` (token version), `aud`
  (`roundbridge:user` or `roundbridge:admin`), `exp`.
- Every authenticated request verifies the signature and audience, loads the account from the
  database, rejects deleted accounts and compares `tv` with the stored `tokenVersion`.
  Authorization decisions (for example `accountType`) always use the database record, never
  token claims alone.
- Tokens issued before the audience claim existed are still accepted for user sessions only;
  they can never authenticate as an admin.
- Cookies: `httpOnly`, `path=/`, `SameSite=Lax` in development, `SameSite=None; Secure` in
  production (required for the split-origin deployment). Logout clears the cookie with the
  same attributes.

### Revocation

`tokenVersion` is incremented on password change (the current device receives a fresh
cookie) and on account deletion. Every token carrying the old version is rejected
immediately. Rotating `JWT_SECRET` revokes every session of both systems.

## Registration and email verification

Implemented in `server/src/controllers/auth.controller.ts` and
`server/src/services/emailVerification.service.ts`, controlled by `EMAIL_VERIFICATION`.

**`required` (default)**
1. `POST /auth/register` always answers `202 { status: "verification_required" }`, whether
   the address is new, pending or already registered (no account enumeration).
   - New address: an unverified account is created and a verification link is emailed.
   - Pending unverified account: it is replaced with the new details and a fresh link.
   - Existing verified account: nothing changes; the owner receives a notice email.
2. The link (`/verify-email?token=…`, 24 hours, single use, stored as a SHA-256 hash) is
   submitted with `POST /auth/verify-email`, which marks the address verified and signs in.
3. Logging in before verifying returns `403 EMAIL_NOT_VERIFIED`; the UI offers to resend
   (`POST /auth/resend-verification`, always `202`).

**`optional`**: registration returns `201` with a session (duplicates get `409 EMAIL_IN_USE`)
and a verification email is still sent.

Accounts created before email verification existed are not locked out. They keep signing in
and can verify from Settings. Until they do, interviews that are linked to them only by email
address (for example guest bookings made with that address) are not shown to them.

## Login

`POST /auth/login` compares against a dummy bcrypt hash when the address is unknown, so
response time and body are the same for unknown addresses and wrong passwords
(`401 INVALID_CREDENTIALS`). Passwords are hashed with bcrypt (cost 12) and must be at least 8
characters with a letter and a number. Login, registration, verification and password change
are rate limited per IP.

## Authorization middleware

| Middleware | Allows |
|---|---|
| `requireUserAuth` | Any active, valid user session |
| `requireCandidateAuth` | User session whose account is a candidate |
| `requireRecruiterAuth` | User session whose account is a recruiter (with a company) |
| `requireAdminAuth` | Admin session |
| `attachUserIfPresent` | Optional user context on public routes |

Recruiter data is always scoped to the recruiter's own company and jobs; candidate data to the
candidate's own account. Cross-tenant access is rejected in the services and covered by the
recruitment integration tests.

## Account deletion

`DELETE /auth/me` requires the current password. See
[`security.md`](security.md#account-deletion) for exactly what is removed and what is kept.
