<p align="center">
  <img src="client/public/brand/roundbridge-mark.svg" width="72" height="72" alt="" />
</p>

<h1 align="center">RoundBridge</h1>

<p align="center"><strong>Connecting talent to opportunity.</strong><br />
AI-Powered Open-Source Recruitment &amp; Interview Platform</p>

---

RoundBridge covers the hiring loop end to end. Recruiters publish jobs with an interview
pipeline and their own interview calendar. Candidates apply with a resume, track every round,
book interviews by chatting with an AI assistant, and meet in a built-in video room. There are
no external scheduling links or third-party video SDKs, and the AI never invents availability:
every slot it offers comes from the same transaction-safe scheduling engine the rest of the app
uses, and nothing is booked, moved or cancelled until the user confirms it.

> Formerly developed as **The Ledger**. The project history is preserved in
> [`docs/history/`](docs/history/README.md).

## Contents

- [Features](#features)
- [How it works](#how-it-works)
- [Tech stack](#tech-stack)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [Testing](#testing)
- [Deployment](#deployment)
- [Documentation](#documentation)
- [Known limitations](#known-limitations)
- [Contributing](#contributing)
- [Security](#security)
- [License](#license)

## Features

**Candidates**
- Register with email verification; optional rich profile (headline, skills, experience,
  education, projects, photo, links). A profile is never required to apply.
- Browse published jobs and public company pages; apply with an uploaded resume (PDF or text).
- Track applications and every interview round; book, reschedule or cancel through the AI
  assistant (with an explicit confirmation step) or the interviews page.
- Join interviews in the built-in meeting room; download calendar (`.ics`) files.
- Delete their account and personal data from Settings.

**Recruiters**
- Company profile with a public page; jobs with an ordered interview pipeline (type, duration,
  location per round); publish, pause, close and duplicate jobs.
- Applications ranked by AI job-fit (ATS) analysis, which is decision support only and never
  shown to candidates. Notes, status changes and round outcomes. Passing a round unlocks the
  next one automatically.
- Their own interview calendar: working hours, breaks, timezone, buffer, minimum notice and
  booking window.
- A recruiter AI assistant for pipeline questions, rescheduling, cancelling and status changes
  (each consequential action requires confirmation).

**Platform**
- One availability engine, transaction-protected booking with conflict re-checks and real
  alternatives when a slot is taken; live updates over Socket.IO.
- 1:1 WebRTC meeting room: camera, microphone, screen share, chat, raise hand, waiting state.
- Email notifications (SMTP, or a console transport for development) and meeting reminders.
- Light and dark themes, responsive layouts, keyboard-accessible UI.
- A legacy single-tenant admin workspace (CLI-provisioned) from the project's booking-product
  origins.

## How it works

```
shortlist ──▶ round 1 ready_to_book ──▶ scheduled ──▶ passed ──▶ round 2 … ──▶ selected
                                                   └─▶ failed ──▶ rejected
```

1. A candidate applies; the job's pipeline is snapshotted onto the application as rounds.
2. ATS analysis runs best-effort (an AI outage never blocks the application).
3. Shortlisting unlocks round 1. The candidate asks the assistant to book ("tomorrow
   afternoon"); it checks the owning recruiter's real calendar, proposes options, and shows a
   confirmation card. Confirming books the interview in a MongoDB transaction and creates a
   meeting room.
4. After the interview the recruiter records the outcome, which unlocks the next round or
   closes the application.

More detail: [`docs/architecture.md`](docs/architecture.md) and
[`docs/ai-integration.md`](docs/ai-integration.md).

## Tech stack

| Layer | Technology |
|---|---|
| Client | React 19, TypeScript, Vite 8, Tailwind CSS 4, TanStack Query, React Router 7, Socket.IO client, Motion |
| Server | Node.js, Express 5, TypeScript, Mongoose 9, Zod 4, Luxon, Socket.IO, jsonwebtoken, bcryptjs, multer, nodemailer |
| Database | MongoDB 4.4+ as a replica set (Atlas in production) |
| AI | OpenRouter behind a provider interface, tool calling with server-side validation |
| Video | Browser WebRTC (STUN), signaled over Socket.IO |
| Quality | `node:test` (server), Vitest + Testing Library (client), Playwright (E2E), oxlint, GitHub Actions |

## Quick start

Requirements: Node.js `^20.19.0` or `>=22.12.0` (developed on Node 24), npm 10+, and MongoDB
4.4+ running as a replica set. Docker users can run everything with Compose instead (see
[`docs/development.md`](docs/development.md#docker)).

```bash
# 1. MongoDB: single-node replica set on port 27018
mkdir -p .mongo-data/db .mongo-data/logs
mongod --replSet rs0 --port 27018 --dbpath .mongo-data/db --bind_ip 127.0.0.1 \
  --logpath .mongo-data/logs/mongod.log --wiredTigerCacheSizeGB 0.25
mongosh --port 27018 --eval 'rs.initiate({_id:"rs0",members:[{_id:0,host:"127.0.0.1:27018"}]})'   # first run only

# 2. Server (http://localhost:4000)
cd server
cp .env.example .env          # set JWT_SECRET; for local dev set EMAIL_VERIFICATION=optional
npm ci
npm run dev

# 3. Client (http://localhost:5173), in another terminal
cd client
npm ci
npm run dev
```

Optional: `npm run seed:dev` (server) loads synthetic recruiters, jobs and candidates into a
local database; `npm run admin:create -- admin@example.com` creates a legacy admin account.

## Configuration

Server variables are validated in `server/src/config/env.ts`; `server/.env.example` documents
each one.

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `MONGODB_URI` | yes | — | Replica-set connection string |
| `JWT_SECRET` | yes | — | Session signing secret, at least 32 characters |
| `CLIENT_ORIGIN` | no | `http://localhost:5173` | Exact client origin, used for CORS, CSRF and Socket.IO |
| `NODE_ENV` / `PORT` | no | `development` / `4000` | |
| `TRUST_PROXY_HOPS` | no | `0` | Reverse-proxy hops (set `1` on Render) |
| `EMAIL_VERIFICATION` | no | `required` | `required` needs SMTP to deliver links; `optional` signs users in at registration |
| `SMTP_HOST` `SMTP_PORT` `SMTP_USER` `SMTP_PASS` `SMTP_FROM` | no | — | Real email delivery; unset logs emails to the console (bodies only outside production) |
| `AI_PROVIDER` / `OPENROUTER_API_KEY` / `OPENROUTER_MODEL` | no | `openrouter` / — / a free model | AI features respond `503` without a key |
| `AI_DAILY_REQUEST_LIMIT` | no | `500` | Process-wide daily cap on AI provider calls (`0` = unlimited) |
| `LEGACY_GUEST_BOOKING_ENABLED` | no | `false` | Re-enables anonymous booking and guest AI chat |

Client: `VITE_API_URL` (build time) is the backend origin when the client is hosted separately;
leave it unset for local development (Vite proxies `/api` and `/socket.io`).

## Testing

```bash
cd server && npm test           # node:test against a local *_test database
cd client && npm test           # Vitest + Testing Library
cd client && npm run test:e2e   # Playwright (see docs/development.md for prerequisites)
```

Server tests need a local MongoDB replica set and refuse to run against anything but a local
database whose name ends in `_test`. Point them at another instance with `TEST_MONGODB_URI`.
CI runs every check on pull requests (`.github/workflows/ci.yml`).

## Deployment

The reference deployment is split-origin: the client on Vercel, the server on Render and the
database on MongoDB Atlas. See [`docs/deployment.md`](docs/deployment.md) for the required
variables (`VITE_API_URL`, `CLIENT_ORIGIN`, `TRUST_PROXY_HOPS`, SMTP), cookie behavior, health
checks (`GET /api/v1/health`) and the release checklist.

## Documentation

| Topic | Document |
|---|---|
| Architecture and data flow | [`docs/architecture.md`](docs/architecture.md) |
| REST API reference | [`docs/api.md`](docs/api.md) |
| Authentication and sessions | [`docs/authentication.md`](docs/authentication.md) |
| Database and models | [`docs/database.md`](docs/database.md) |
| AI assistants and ATS | [`docs/ai-integration.md`](docs/ai-integration.md) |
| Socket.IO and WebRTC | [`docs/realtime.md`](docs/realtime.md) |
| Security model | [`docs/security.md`](docs/security.md) |
| Local development and Docker | [`docs/development.md`](docs/development.md) |
| Deployment | [`docs/deployment.md`](docs/deployment.md) |
| Troubleshooting | [`docs/troubleshooting.md`](docs/troubleshooting.md) |
| Brand guidelines | [`docs/branding.md`](docs/branding.md) |
| Engineering rules | [`CLAUDE.md`](CLAUDE.md) |

## Known limitations

- No password-reset flow for either account system.
- WebRTC uses STUN only; calls behind restrictive NATs may fail without a TURN relay.
- Meeting rooms are 1:1; recording is a disabled placeholder.
- Recruiters cannot block time on their calendars (only the legacy admin calendar can).
- The legacy admin workspace and guest manage links predate the recruiter model and use their
  own global schedule. Anonymous booking is disabled by default.
- After a booking transaction commits, linking the interview to its application round is a
  separate write; a crash in that window can leave an unlinked interview.
- The default OpenRouter free model has a small daily quota, and free models occasionally
  ignore the plain-text instruction (stray Markdown in replies).
- The AI daily budget is per server process and resets on restart.
- Resumes and photos are stored on the server's local disk; on hosts with ephemeral disks
  (Render's default) they are lost on redeploy unless a persistent disk is attached.
- Single-instance design: Socket.IO, reminders and the AI budget run in-process.
- Unknown client URLs render an empty page instead of a "not found" screen.

Planned work is tracked in [`ROADMAP.md`](ROADMAP.md).

## Contributing

Contributions are welcome. Read [`CONTRIBUTING.md`](CONTRIBUTING.md) and the
[Code of Conduct](CODE_OF_CONDUCT.md) first, and see [`SUPPORT.md`](SUPPORT.md) for where to
ask questions.

## Security

Please do not report vulnerabilities in public issues. See [`SECURITY.md`](SECURITY.md).

## License

[MIT](LICENSE) © 2026 Ajay Chauhan. Third-party components and fonts are listed in
[`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
