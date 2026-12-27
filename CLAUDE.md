# RoundBridge — Engineering Guide

RoundBridge (formerly "The Ledger") is an AI-powered, open-source recruitment and interview
platform. Recruiters publish jobs with an interview pipeline and their own interview calendar;
candidates apply with a resume, receive AI-assisted (ATS) review, book each interview round
through an AI assistant, and meet in a built-in WebRTC meeting room.

This file is the binding guide for working in this repository: current architecture,
permanent rules and how to verify changes. The full engineering history (original product
specification, design rationale, three product pivots and earlier audits) is preserved verbatim
in [`docs/history/`](docs/history/README.md). Read the relevant history section before
changing a subsystem whose design decisions you do not understand.

> Code comments that cite `CLAUDE.md §N` (for example `§13`, `§36.1`, `§37.2`) refer to the
> section numbering of
> [`docs/history/CLAUDE-engineering-history.md`](docs/history/CLAUDE-engineering-history.md).
> Sections 1–9 below use their own numbering.

## 1. Engineering workflow (permanent)

Inspect → Understand → Plan → Implement → Verify → Review → Fix → Document.

- Inspect existing code before modifying it. Do not rewrite working functionality without
  understanding why it is the way it is (search `docs/history/` for the decision).
- Reuse existing services, hooks and components; do not duplicate business logic.
- Never claim a check passed unless it was actually run. Report failures with their output.
- Never delete user data, real or local, to make a test or migration pass. Scope every
  cleanup query to the exact identifiers a test created (see section 8).
- Do not commit, push, merge, deploy or change production configuration without explicit
  approval from the maintainer.

## 2. Architecture

```
React SPA (client/) ──REST /api/v1──▶ Express (server/) ──▶ services ──▶ MongoDB (replica set)
        │  ◀──Socket.IO /calendar, /meeting──┘                 │
        └── WebRTC peer-to-peer (signaled over /meeting)       └──▶ AI provider (OpenRouter)
```

- **Client** (`client/`): React 19, TypeScript, Vite 8, Tailwind CSS 4, TanStack Query,
  React Router 7 (declarative routes only, no data router), Socket.IO client, Motion
  (`motion/react`), Lenis on the landing page. Forms use plain React state; there is no
  client-side schema library. All authoritative validation is on the server.
- **Server** (`server/`): Node.js, Express 5, TypeScript, Mongoose 9, Zod 4, Luxon,
  Socket.IO, jsonwebtoken, bcryptjs, multer, nodemailer, helmet, express-rate-limit.
- **Layering**: `routes/` wire middleware and handlers only; `controllers/` parse input and
  shape responses; `services/` hold all business logic; `models/` are the data source of
  truth; `validators/` hold Zod schemas for every request body.
- **Database**: MongoDB **4.4 or newer**, always a **replica set** (booking uses multi-document
  transactions). Production uses MongoDB Atlas.
- Details: [`docs/architecture.md`](docs/architecture.md), [`docs/api.md`](docs/api.md),
  [`docs/database.md`](docs/database.md), [`docs/realtime.md`](docs/realtime.md).

## 3. Implemented functionality (current)

- Self-service accounts for candidates and recruiters (one `User` model, `accountType`), with
  email verification. A separate, CLI-provisioned admin system for the legacy workspace.
- Companies (public profile pages), jobs with an ordered interview pipeline, applications
  that snapshot the pipeline into rounds (`locked → ready_to_book → scheduled → passed/failed`).
- Resume upload (PDF/plain text) with best-effort AI ATS analysis visible to recruiters only.
- Per-recruiter interview calendars (working hours, breaks, timezone, buffer, notice, window)
  served by one `AvailabilityService`; transaction-safe booking with conflict re-checks.
- AI assistants for candidates and recruiters (plus legacy admin and disabled-by-default guest
  modes). Consequential actions are proposed by the AI and executed only after the user
  confirms them in the UI.
- Built-in 1:1 WebRTC meeting room (camera, mic, screen share, chat, raise hand). STUN only.
- Notifications by email (SMTP) or console transport; 30/5-minute meeting reminders.
- Light/dark themes, responsive layouts, route-level code splitting.

Not implemented (do not document as existing): password reset, analytics dashboards, recording,
panel interviews, TURN relay, calendar integrations, SMS.

## 4. Security requirements (permanent)

See [`docs/security.md`](docs/security.md) and [`docs/authentication.md`](docs/authentication.md).

- Sessions are JWTs (HS256) in httpOnly cookies with audience (`roundbridge:user` /
  `roundbridge:admin`) and role claims, verified against the database on every request, and
  revocable through `tokenVersion`. Never accept a user token for admin routes or vice versa.
- State-changing `/api` requests are CSRF-checked against `CLIENT_ORIGIN`
  (`middleware/csrfProtection.ts`); Socket.IO handshakes check the origin too.
- Email-based ownership (guest interviews booked under an address) is honored only for a
  verified email address.
- User-supplied links must be `http(s)` (`validators/common.validators.ts`) and rendered with
  `safeHref()` on the client.
- AI output is never trusted: tools are context-scoped, every argument is Zod-validated,
  authorization is enforced in the tool handler, tool results are treated as data, and
  consequential tools only create a `PendingAiAction` that the user must confirm.
- Uploads are checked by file signature, not just MIME type. Logs never contain tokens, query
  strings or email bodies in production.
- Seed scripts refuse production or remote databases; tests refuse anything but a local
  `*_test` database (`utils/databaseSafety.ts`).
- Report vulnerabilities privately (see `SECURITY.md`); never in public issues.

## 5. Design system (permanent)

Source of truth: `client/src/styles/tokens.css` (rationale in the history archive, section 6).

- Type: IBM Plex Sans (UI) and IBM Plex Mono (times, dates, durations, the wordmark).
- Palette: warm paper/ink neutrals with a single amber accent; a designed dark theme that
  overrides the same custom properties (no `dark:` variants).
- Flat fills, restrained elevation, no gradients or heavy blur; status never relies on color
  alone; amber is not used for small text (contrast).
- Brand: `client/src/components/brand/Brand.tsx` (`BrandMark`, `Wordmark`) and
  `client/src/lib/brand.ts`. See [`docs/branding.md`](docs/branding.md).
- `lucide-react` has no brand icons (GitHub, LinkedIn, …): importing them compiles but breaks
  at runtime. Use generic icons.

## 6. Compatibility-sensitive identifiers (do not rename without a migration plan)

Cookie names `user_session` / `admin_session`; database names (`booking_system`,
`booking_system_test`); API paths under `/api/v1`; Socket.IO namespaces `/calendar` and
`/meeting`; calendar UIDs (`<id>@the-ledger`, `<id>@theledger`); environment variable names;
the `theme` localStorage key.

## 7. Conventions

- Client features live in `client/src/features/<domain>/{api,components,hooks,pages}`. `api/`
  files are typed fetch wrappers only.
- TanStack Query keys are shared across pages that need the same data (for example
  `['my-applications']`, `['recruiter-applications']`); do not fork keys per page.
- Long AI requests: track sending state explicitly (`isSending`), not `mutation.isPending`,
  which has been observed to stick on very long requests.
- When a schema change alters an existing index's shape, add the model to the
  `syncIndexes()` list in `server/src/server.ts`; autoIndex never repairs a stale index.
- Add a dependency only if it materially reduces complexity, is maintained, and the feature
  cannot reasonably be built without it.
- Repository files use LF line endings (the history archive keeps its original CRLF bytes).

## 8. Testing and verification

Run before considering any change complete (details: [`docs/development.md`](docs/development.md)):

```bash
cd server && npm run typecheck && npm run lint && npm test && npm run build
cd client && npm run typecheck && npm run lint && npm test && npm run build
```

- Server tests use `node:test` against a real local MongoDB replica set and run sequentially
  (`--test-concurrency=1`). Set `TEST_MONGODB_URI` to a local database whose name ends in
  `_test`; the default is `mongodb://127.0.0.1:27018/booking_system_test?replicaSet=rs0`.
- Tests share one database: give new fixtures distinct identifiers and time windows, and clean
  up only what the test created.
- Client tests use Vitest and Testing Library; end-to-end tests use Playwright
  (see `docs/development.md`). External AI providers are always mocked in tests.

## 9. Current limitations

See the "Known limitations" section of [`README.md`](README.md) and
[`ROADMAP.md`](ROADMAP.md). Notable: no password reset; STUN-only WebRTC; the legacy admin
workspace and guest booking flow predate the recruiter model; the interview-to-round link is
written after the booking transaction commits (narrow crash window).
