# Security model

This document describes the controls RoundBridge relies on. To report a vulnerability, follow
[`SECURITY.md`](../SECURITY.md); do not open a public issue.

## Trust boundaries

- The browser, the AI model and uploaded files are untrusted. The server validates every
  input with Zod and enforces authorization in services and tool handlers.
- MongoDB is the only source of truth. The AI provider receives the minimum data needed and
  never receives credentials or session tokens.

## Controls

| Area | Control | Where |
|---|---|---|
| Sessions | HS256 JWT in httpOnly cookies, audience + role claims, database lookup and `tokenVersion` revocation on every request; separate user and admin audiences | `services/session.service.ts`, `middleware/userAuth.ts`, `middleware/adminAuth.ts` |
| CSRF | `Origin`/`Referer` must match `CLIENT_ORIGIN` for state-changing `/api` requests; Socket.IO handshakes check `Origin` | `middleware/csrfProtection.ts`, `sockets/socketServer.ts` |
| CORS | Single allowed origin with credentials | `app.ts` |
| Headers | `helmet()` defaults | `app.ts` |
| Account enumeration | Identical responses for registration, resend and login failures; dummy bcrypt comparison | `controllers/auth.controller.ts` |
| Email ownership | Verification tokens (SHA-256 at rest, 24 h, single use); email-based interview ownership only for verified addresses | `services/emailVerification.service.ts`, `services/interview.service.ts` |
| Passwords | bcrypt cost 12; minimum length and character rules; change revokes other sessions | `controllers/auth.controller.ts` |
| Rate limiting | Per-IP limits on auth, verification, deletion, uploads, applications, manage links and AI routes | `routes/*.route.ts` |
| Input | Zod schemas for every body; JSON body limit 100 kB; http(s)-only links | `validators/`, `validators/common.validators.ts` |
| Output | Links rendered through `safeHref()`; React escapes text by default | `client/src/lib/safeHref.ts` |
| Uploads | Size limits (resume 5 MB, photo 2 MB), MIME allow-list and file-signature check; storage path containment | `services/resume.service.ts`, `services/avatar.service.ts`, `utils/fileSignature.ts` |
| Multi-tenancy | Recruiter queries scoped to the recruiter's company and jobs; candidate queries to the account | services, `test/` and `routes/recruitment.test.ts` |
| AI | Context-scoped tools, Zod-validated arguments, server-side authorization, untrusted-data prompt rules, human confirmation for consequential actions, rate limits and a daily budget | `ai/`, see [`ai-integration.md`](ai-integration.md) |
| ATS privacy | Contact details redacted before analysis; results visible to recruiters only | `ai/atsAnalysis.service.ts` |
| Public data | Public calendar and socket events omit recruiter interview timing | `services/calendarView.service.ts`, `events/interviewEvents.ts` |
| Legacy anonymous endpoints | Anonymous booking and guest AI disabled unless `LEGACY_GUEST_BOOKING_ENABLED=true` | `middleware/legacyGuestGate.ts` |
| Logging | Request URLs logged without query strings or token segments; production email transport logs only a masked recipient and subject | `utils/redact.ts`, `services/notifications/notificationTransport.ts` |
| Secrets | Environment variables only; `.env` files are git-ignored; startup fails without a 32+ character `JWT_SECRET` | `config/env.ts` |
| Data safety | Seed script refuses production or remote databases; tests refuse non-local or non-`_test` databases | `utils/databaseSafety.ts` |

Regression tests for these controls live in `server/src/test/security.regression.test.ts`
alongside the auth, AI and recruitment test suites.

## Account deletion

`DELETE /api/v1/auth/me` requires the current password and then:

1. Cancels the user's upcoming interviews. For recruiters, also cancels upcoming interviews on
   their jobs and closes their jobs; the company record is kept so past applications remain
   intelligible.
2. Withdraws the user's active applications and clears their ATS analysis and recruiter notes.
3. Deletes the user's resume files and records, and their profile photo.
4. Replaces the candidate name and email on interviews linked to the account.
5. Replaces the account with a tombstone (`Deleted user`, an unroutable address, a random
   password hash, empty profile, `deletedAt`), increments `tokenVersion` and clears the cookie.
6. Emails a confirmation to the original address.

Interview and application records are retained in anonymized form because the other party
(recruiter or candidate) has a legitimate record of the process. Operators should define how
long such records are retained in their own privacy policy.

## Operating recommendations

- Use a long random `JWT_SECRET` and rotate it if it may have leaked (this signs everyone out).
- Configure SMTP in production so `EMAIL_VERIFICATION=required` works.
- Set `CLIENT_ORIGIN` to the exact client origin and `TRUST_PROXY_HOPS` to the real number of
  proxies.
- Keep `LEGACY_GUEST_BOOKING_ENABLED` unset unless you need the original anonymous booking flow.
- Restrict MongoDB network access to the application's egress addresses.
- Run `npm audit` regularly; CI runs it on every pull request.

## Dependency status

Audited on 2026-12-27 with `npm audit` against the public registry:

| Package | Before | After | Notes |
|---|---|---|---|
| server | 14 advisories (3 critical, 8 high, 3 moderate) | **0** | 13 resolved by in-range lockfile updates (body-parser, engine.io, ip-address, mongodb, mongoose, multer, proxy-addr, qs, semver, socket.io-adapter, ws, zod and transitive packages). `nodemailer` upgraded 9 → 11 (major): the project only uses `createTransport` and `sendMail` with validated addresses; verified with typecheck, a transport smoke test and the full test suite. |
| client | 7 advisories (1 critical, 6 high) | **0** | Lockfile updates (vite 8.4, engine.io-client, nanoid, source-map-js, ws) and `react-router-dom` pin moved 7.18.1 → 7.18.8 (same exact-pin policy). |

Compatibility impact: the patched MongoDB driver (7.9) requires **MongoDB 4.4 or newer**; the
project's tests now run against MongoDB 8.0. The client's main bundle grew by about 18 kB
(about 3%) after the Vite update changed chunking.

Runtime requirement: Node.js `^20.19.0 || >=22.12.0` (the strictest dependency engines are
Vite 8, Mongoose 9 and the MongoDB driver). CI tests Node 22 and 24.
