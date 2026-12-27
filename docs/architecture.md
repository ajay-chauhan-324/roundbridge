# Architecture

## Overview

```
┌──────────────────────┐   REST /api/v1 (JSON, cookies)   ┌───────────────────────────┐
│  client/ (React SPA) │ ───────────────────────────────▶ │  server/ (Express 5)       │
│  Vite build, static  │ ◀─── Socket.IO /calendar ─────── │  routes → controllers →    │
│  hosting (Vercel)    │ ◀──▶ Socket.IO /meeting ───────▶ │  services → models         │
└──────────┬───────────┘                                  └──────┬─────────────┬──────┘
           │ WebRTC media (peer-to-peer, STUN)                   │             │
           ▼                                                     ▼             ▼
      other participant                                MongoDB replica set   AI provider
                                                       (transactions)        (OpenRouter)
```

- The **server** is the single source of truth. All validation, authorization and business
  rules run there; the client renders state and handles UI interaction.
- **MongoDB** must be a replica set because booking uses multi-document transactions.
- The **AI provider** is reached only from the server through `server/src/ai/providers/`.
  The model never touches the database: it calls tools, and each tool calls the same services
  the REST API uses.

## Server layout (`server/src`)

| Folder | Responsibility |
|---|---|
| `app.ts` / `server.ts` | Express app (middleware order, router mounts) / process startup, index sync, graceful shutdown |
| `config/` | `env.ts` (Zod-validated environment), database connection, schedule defaults |
| `routes/` | Router wiring, per-route rate limits and auth middleware; no logic |
| `controllers/` | Parse and validate input, call services, shape responses |
| `services/` | Business logic: availability, interviews, applications, jobs, companies, resumes, sessions, email verification, account deletion, notifications, meeting reminders |
| `models/` | Mongoose schemas (`User`, `AdminUser`, `Company`, `Job`, `Application`, `Resume`, `Interview`, `ScheduleConfig`, `BlockedSlot`, `BookingLock`, `PendingAiAction`) |
| `validators/` | Zod schemas for request bodies, shared URL validators |
| `middleware/` | Auth (`userAuth`, `candidateAuth`, `recruiterAuth`, `adminAuth`), CSRF, legacy gate, error handler |
| `ai/` | Provider abstraction and budget, tool definitions, conversation loop, ATS analysis |
| `sockets/` | `/calendar` broadcast namespace, `/meeting` signaling namespace |
| `events/` | In-process domain events published by the interview service |
| `scripts/` | Admin creation, synthetic seed data, historical data migrations |
| `utils/` | Redaction, file signatures, database safety guards |
| `test/` | Shared test helpers and cross-cutting security regression tests |

Middleware order in `app.ts`: helmet → CORS (credentials, `CLIENT_ORIGIN`) → JSON body (100 kB)
→ cookie parser → request logger (redacted) → CSRF check on `/api` → routers → 404 → error
handler.

## Client layout (`client/src`)

| Folder | Responsibility |
|---|---|
| `app/` | `App.tsx` routes (lazy-loaded pages), TanStack Query client |
| `components/` | Layouts (navs, shells, standalone card), UI primitives, brand mark |
| `features/<domain>/` | `api/` (typed fetch wrappers), `components/`, `hooks/`, `pages/` for `auth`, `jobs`, `applications`, `interviews`, `calendar`, `meetings`, `ai`, `settings`, `dashboard`, `recruiter`, `admin`, `booking` (guest manage links), `marketing`, `theme` |
| `hooks/` | Cross-feature hooks such as `useRealtimeInvalidation` |
| `lib/` | `apiClient` (fetch wrapper with typed errors), `safeHref`, brand constants, date helpers |
| `styles/` | `tokens.css` (design tokens, dark theme), `global.css` |

Server state is held in TanStack Query. Socket.IO `/calendar` events only invalidate queries;
they never carry the data itself.

## Key flows

### Application and pipeline

`Job.pipeline` is copied into `Application.rounds[]` at apply time. Round state is a strict
server-side state machine: `locked → ready_to_book → scheduled → passed | failed`. Shortlisting
unlocks round 1; passing a round unlocks the next; passing the last marks the application
`selected`; failing any round marks it `rejected`.

### Booking

1. `AvailabilityService` computes free slots for the owning recruiter's `ScheduleConfig`
   (working hours, breaks, buffer, minimum notice, booking window, existing interviews).
2. `interview.service` opens a transaction, first touches the shared `BookingLock` singleton
   document (so concurrent booking transactions write-conflict and one retries or fails),
   re-checks the conflict inside the transaction, creates the `Interview` (video interviews get
   an in-platform meeting room, `/meeting/:meetingId`) and commits.
3. A slot taken concurrently returns `409 SLOT_CONFLICT` with real alternatives.
4. Domain events are broadcast on `/calendar` so open pages refetch.

### AI action confirmation

Consequential AI tools (book, reschedule, cancel, status change, block time) run a `prepare`
step that validates and authorizes the request and stores a `PendingAiAction` (10-minute TTL).
The client renders a confirmation card; `POST …/ai/actions/:id/confirm` atomically claims the
action, rebuilds the context from the current session and executes the handler. See
[`ai-integration.md`](ai-integration.md).

## Legacy surfaces

The admin workspace (`/admin/*`, separate `AdminUser` accounts, global schedule and blocked
slots) and guest manage links (`/manage/:token`) come from the project's original booking
product. Anonymous creation of interviews and the guest AI chat are disabled unless
`LEGACY_GUEST_BOOKING_ENABLED=true`; manage links for existing interviews keep working. See
the history archive (§36) for why these were kept.
