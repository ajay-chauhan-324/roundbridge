# Deployment

The reference deployment is split-origin: the static client on Vercel, the API on Render and
the database on MongoDB Atlas. Any static host plus any Node.js host works the same way.

## Server (Render or any Node.js host)

- Build: `npm ci && npm run build` in `server/`. Start: `npm start` (`node dist/server.js`).
- Node.js `^20.19.0 || >=22.12.0`. Pin the version on your host (for example Render's
  `NODE_VERSION` variable) so upgrades are deliberate.
- Health check: `GET /api/v1/health` (`200` with a connected database, `503` otherwise).
- Graceful shutdown on `SIGTERM`/`SIGINT` (sockets, HTTP, database; 10 s backstop).

Environment variables (validated at startup; see `server/.env.example`):

| Variable | Production value |
|---|---|
| `NODE_ENV` | `production` (enables `SameSite=None; Secure` cookies and production logging) |
| `MONGODB_URI` | Atlas `mongodb+srv://…` connection string (replica set, MongoDB 4.4+) |
| `JWT_SECRET` | 48+ random bytes, hex encoded |
| `CLIENT_ORIGIN` | Exact client origin, for example `https://app.example.com` (no trailing slash) |
| `TRUST_PROXY_HOPS` | `1` on Render and most PaaS hosts |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Your email provider (port 465 uses implicit TLS, 587 STARTTLS) |
| `EMAIL_VERIFICATION` | `required` once SMTP works; `optional` only as a temporary fallback |
| `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` | Optional; AI features are disabled without a key |
| `AI_DAILY_REQUEST_LIMIT` | Daily cap on AI provider calls per process (default 500) |

If `EMAIL_VERIFICATION=required` and `SMTP_HOST` is unset, the server logs a startup warning:
new users could not verify their accounts.

### File storage

Resumes and photos are written to `server/uploads/` on local disk. Render's default disk is
ephemeral: uploads are lost on every deploy or restart. Options, from least to most effort:

| Option | Cost | Code change | Notes |
|---|---|---|---|
| Render persistent disk mounted at the server's `uploads` directory | Paid (disks need a paid instance) | None | Simplest; single instance only |
| MongoDB GridFS in the existing Atlas cluster | No new service | Storage adapter in `resume.service.ts` / `avatar.service.ts` | Counts against the cluster's storage quota (512 MB on the free tier); fine for small deployments |
| S3-compatible object storage (Cloudflare R2, Backblaze B2) | Free tiers available (about 10 GB) | Storage adapter + credentials | Scales and survives redeploys; R2 has no egress fees |

Until one of these is in place, treat uploads on ephemeral hosts as temporary. A pluggable
storage adapter is on the roadmap.

### Scaling

One instance is assumed: Socket.IO uses the in-memory adapter, domain events and meeting
reminders run in-process, and the AI budget is per process. Multiple instances need a shared
Socket.IO adapter, sticky sessions and a single reminder worker.

## Client (Vercel or any static host)

- Build: `npm ci && npm run build` in `client/`; output in `client/dist/`.
- Set `VITE_API_URL` at build time to the API origin (for example `https://api.example.com`,
  no trailing slash, no `/api/v1`).
- Serve `index.html` for unknown paths (SPA routing). `client/vercel.json` does this on Vercel.
- `og:image` in `index.html` is relative; replace it with an absolute URL for reliable social
  previews on a fixed domain.

## Split-origin checklist

1. `VITE_API_URL` (client build) = API origin.
2. `CLIENT_ORIGIN` (server) = client origin, exactly. It drives CORS, CSRF checks and the
   Socket.IO origin check; a mismatch shows up as CORS errors or `403 CSRF_REJECTED`.
3. `NODE_ENV=production` so cookies are `SameSite=None; Secure`.
4. `TRUST_PROXY_HOPS=1` behind Render's proxy so rate limits see real client IPs.

## Release checklist

1. CI green on the release commit (typecheck, lint, tests, builds, `npm audit`).
2. Environment reviewed against the table above; SMTP verified with a test registration.
3. Database backup or Atlas snapshot taken.
4. Deploy the server, then confirm `/api/v1/health`; deploy the client.
5. Smoke test with test accounts: admin sign-in, candidate sign-in, registration and email
   verification, an AI booking proposal confirmed and one declined, a recruiter status change,
   a resume upload, a meeting join.
6. Watch logs for `CSRF_REJECTED`, `AI_RATE_LIMITED` and 5xx responses.

## Rollback

Prefer configuration fixes (for example `EMAIL_VERIFICATION=optional`, correcting
`CLIENT_ORIGIN`) or a forward fix. Releases so far add fields with defaults and do not require
data migrations, so redeploying a previous build is possible, but do not roll back past a
security fix: revert only the specific change that misbehaves.
