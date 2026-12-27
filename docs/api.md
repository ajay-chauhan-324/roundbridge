# REST API reference

All routes are under `/api/v1` and exchange JSON (file uploads use `multipart/form-data`).
The authoritative wiring is `server/src/app.ts` plus `server/src/routes/`; request bodies are
defined by the Zod schemas in `server/src/validators/` and the controllers.

## Conventions

- **Authentication**: httpOnly cookies. `user_session` for candidates and recruiters,
  `admin_session` for the legacy admin workspace. Browsers must send credentials
  (`fetch(..., { credentials: 'include' })`).
- **CSRF**: non-GET requests that carry an `Origin` or `Referer` header must come from
  `CLIENT_ORIGIN`, otherwise `403 CSRF_REJECTED`.
- **Errors**: `{ "error": { "code": "SOME_CODE", "message": "Human readable" } }`. Common codes:
  `VALIDATION_ERROR` (400), `MALFORMED_REQUEST` (400), `UNAUTHORIZED` (401),
  `INVALID_CREDENTIALS` (401), `EMAIL_NOT_VERIFIED` (403), `FORBIDDEN` (403), `NOT_FOUND`
  (404), `SLOT_CONFLICT` (409, with an `alternatives` array), `PAYLOAD_TOO_LARGE` (413),
  rate limiting (429), `AI_RATE_LIMITED` / provider unavailable (503).
- **Rate limits** are per IP and per route group (see the route files); typical windows are
  15 minutes.

Auth column: **public**, **user** (any signed-in candidate or recruiter), **candidate**,
**recruiter**, **admin**, **token** (guest manage token in the path).

## Health and public data

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/health` | public | `200` when the database is connected, `503` otherwise |
| GET | `/jobs` | public | Published jobs (filters via query string) |
| GET | `/jobs/:idOrSlug` | public | Job detail |
| GET | `/companies/:id` | public | Public company profile |
| GET | `/availability` | public | Legacy global-calendar availability |
| GET | `/calendar` | public | Legacy global calendar view; recruiter-pipeline interviews are excluded |

## Authentication and account (`/auth`)

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/auth/register` | public | Create an account. With `EMAIL_VERIFICATION=required`: always `202 { status: "verification_required" }` (identical for existing addresses). With `optional`: `201` and a session |
| POST | `/auth/verify-email` | public | `{ token }` from the email link; verifies and signs in |
| POST | `/auth/resend-verification` | public | `{ email }`; always `202` |
| POST | `/auth/login` | public | `{ email, password }`; `401 INVALID_CREDENTIALS` or `403 EMAIL_NOT_VERIFIED` |
| POST | `/auth/logout` | public | Clears the session cookie |
| GET | `/auth/me` | user | Current user (includes `emailVerified`) |
| PATCH | `/auth/me` | user | Update profile fields (links must be http(s)) |
| POST | `/auth/me/verification-email` | user | Send a verification link to the signed-in user |
| POST | `/auth/change-password` | user | Revokes other sessions and issues a new cookie |
| DELETE | `/auth/me` | user | `{ password }`; deletes the account (see [security.md](security.md#account-deletion)) |
| POST | `/me/photo` | user | Upload profile photo (`photo` field; PNG, JPEG or WebP) |
| DELETE | `/me/photo` | user | Remove profile photo |
| GET | `/me/photo/file` | user | Own photo file |

## Candidates

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/applications` | candidate | Own applications |
| POST | `/applications` | candidate | Apply to a job with a resume |
| GET | `/applications/:id` | candidate | Application detail with rounds |
| GET | `/applications/:id/availability` | candidate | Free slots for the ready round (recruiter's calendar) |
| POST | `/applications/:id/schedule` | candidate | Book the ready round |
| GET | `/resumes` | candidate | Own resumes |
| POST | `/resumes` | candidate | Upload (`resume` field; PDF or plain text, signature-checked) |
| PATCH | `/resumes/:id/default` | candidate | Make default |
| DELETE | `/resumes/:id` | candidate | Delete |
| GET | `/resumes/:id/file` | candidate | Download own resume |
| GET | `/my/interviews` | candidate | Own interviews (by account, or by verified email) |
| GET | `/my/interviews/:id` | candidate | Interview detail |
| PATCH | `/my/interviews/:id` | candidate | Reschedule |
| DELETE | `/my/interviews/:id` | candidate | Cancel |
| GET | `/meetings/:meetingId` | user | Meeting metadata for a participant |

## Recruiters (`/recruiter`)

| Method | Path | Auth | Description |
|---|---|---|---|
| GET, PATCH | `/recruiter/company` | recruiter | Own company profile |
| GET, POST | `/recruiter/jobs` | recruiter | List / create jobs |
| GET, PATCH | `/recruiter/jobs/:id` | recruiter | Job detail / update |
| POST | `/recruiter/jobs/:id/publish` · `/pause` · `/close` · `/duplicate` | recruiter | Job lifecycle |
| GET | `/recruiter/jobs/:jobId/applications` | recruiter | Applications for one job |
| GET | `/recruiter/applications` | recruiter | All applications across own jobs |
| GET | `/recruiter/applications/:id` | recruiter | Application detail with ATS analysis |
| PATCH | `/recruiter/applications/:id/status` | recruiter | Change status (shortlisting unlocks round 1) |
| PATCH | `/recruiter/applications/:id/notes` | recruiter | Private notes |
| POST | `/recruiter/applications/:id/rounds/:order/outcome` | recruiter | Record pass / fail |
| GET | `/recruiter/applications/:id/resume` · `/photo` | recruiter | Candidate files |
| GET | `/recruiter/interviews` | recruiter | Interviews on own jobs |
| PATCH, DELETE | `/recruiter/interviews/:id` | recruiter | Reschedule / cancel |
| GET, PUT | `/recruiter/schedule` | recruiter | Own interview calendar |

## AI assistants

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/my/ai/chat` | candidate | Candidate assistant turn: `{ messages, timezone, activeApplicationId? }` → `{ reply, actions }` |
| POST | `/recruiter/ai/chat` | recruiter | Recruiter assistant turn |
| POST | `/admin/ai/chat` | admin | Legacy admin assistant turn |
| POST | `/ai/chat` | public | Guest assistant; `404` unless `LEGACY_GUEST_BOOKING_ENABLED=true` |
| POST | `/{my,recruiter,admin}/ai/actions/:actionId/confirm` | as chat | Execute a proposed action → `{ reply, actions, succeeded }` |
| POST | `/{my,recruiter,admin}/ai/actions/:actionId/decline` | as chat | Discard a proposed action |
| POST | `/ai/actions/:actionId/{confirm,decline}` | public | Guest equivalents (gated like `/ai/chat`) |

A consequential tool call returns an action
`{ type: "confirmation_required", actionId, toolName, summary, expiresAt }`; nothing changes
until it is confirmed. Proposals expire after 10 minutes and can be confirmed once.

## Guest manage links (`/interviews`)

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/interviews` | public | Anonymous booking; `404` unless `LEGACY_GUEST_BOOKING_ENABLED=true` |
| GET, PATCH, DELETE | `/interviews/manage/:token` | token | View, reschedule or cancel the interview the token belongs to |

## Legacy admin (`/admin`)

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/admin/auth/login`, `/admin/auth/logout` | public | Admin session |
| GET | `/admin/auth/me` | admin | Current admin |
| GET | `/admin/dashboard` | admin | Summary counts |
| GET, POST | `/admin/interviews` | admin | List / create on the global calendar |
| PATCH, DELETE | `/admin/interviews/:id` | admin | Reschedule / cancel |
| GET, PUT | `/admin/schedule` | admin | Global schedule configuration |
| GET, POST | `/admin/blocked-slots` | admin | Blocked time |
| DELETE | `/admin/blocked-slots/:id` | admin | Remove blocked time |
| GET | `/admin/candidates` | admin | Candidates on the global calendar |
| GET | `/admin/candidates/:email/interviews` | admin | One candidate's interviews |
