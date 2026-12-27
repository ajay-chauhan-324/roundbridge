# Database

MongoDB **4.4 or newer**, deployed as a **replica set** (the MongoDB Node.js driver used by
Mongoose 9.13 requires 4.4+, and interview booking uses multi-document transactions, which a
standalone `mongod` cannot run). Production uses MongoDB Atlas; local development uses a
single-node replica set (see [`development.md`](development.md)).

## Collections

| Model | Purpose | Notes |
|---|---|---|
| `User` | Candidates and recruiters | `accountType`, profile fields, `tokenVersion`, `emailVerifiedAt`, `requiresEmailVerification`, hashed verification token (not selected by default), `deletedAt` |
| `AdminUser` | Legacy admin accounts | `tokenVersion` |
| `Company` | One per recruiter | Public profile fields; links are http(s) only |
| `Job` | Job postings | `pipeline[]` of rounds, status `draft/published/paused/closed`, slug |
| `Application` | Candidate ↔ job | `rounds[]` snapshot of the pipeline, status, `atsAnalysis`, `recruiterNotes` |
| `Resume` | Uploaded resumes | File stored under `server/uploads/resumes/`, extracted text |
| `Interview` | Booked interviews | Time range, timezone, status, `manageTokenHash`, `userId`, `recruiterId`, `applicationId`, meeting state, reschedule history, reminder flags |
| `ScheduleConfig` | Calendars | Per recruiter, plus the legacy `singleton: 'default'` global calendar |
| `BlockedSlot` | Blocked time | Legacy global calendar only |
| `BookingLock` | Concurrency guard | Singleton document touched first in every booking transaction |
| `PendingAiAction` | AI proposals awaiting confirmation | `actionId` (unique), `ownerKey`, `toolName`, `args`, `status`; TTL index on `expiresAt` (10 minutes) |

Files (resumes, avatars) live on the server's local filesystem under `server/uploads/`, not in
MongoDB. On hosts with ephemeral disks, mount persistent storage or expect uploads to be lost on
redeploy (see [`deployment.md`](deployment.md)).

## Indexes

Mongoose creates missing indexes automatically. When a change alters the shape of an existing
index, add the model to the `syncIndexes()` list in `server/src/server.ts`; otherwise existing
databases keep the stale index (this caused real duplicate-key failures in the project's
history).

## Data lifecycle

- Account deletion anonymizes rather than hard-deletes records that other parties depend on
  (interviews, applications) and deletes personal files. See
  [`security.md`](security.md#account-deletion).
- `PendingAiAction` documents expire automatically through the TTL index.
- Cancelled interviews are soft-deleted (`status: cancelled`) and keep their history.

## Scripts and safety guards

| Command (in `server/`) | What it does | Guard |
|---|---|---|
| `npm run seed:dev` / `seed:dev:remove` | Adds / removes synthetic recruiters, jobs, candidates and applications | Refuses `NODE_ENV=production` and any non-local or `mongodb+srv` URI |
| `npm run admin:create -- <email>` | Creates an admin account and prints a generated password once | — |
| `npm run migrate:interviews`, `npm run backfill:interview-recruiter-id` | Historical one-time migrations from earlier data models | Run only with a backup and maintainer approval |

Tests use `TEST_MONGODB_URI` (default
`mongodb://127.0.0.1:27018/booking_system_test?replicaSet=rs0`) and refuse to run unless the
host is local and the database name ends in `_test`.

## Upgrading an existing local MongoDB 4.2 data directory

The current driver cannot connect to MongoDB 4.2. Data files cannot jump directly from 4.2 to
7.x/8.x. Two safe options, both leaving the original directory untouched:

1. **Dump and restore** (simplest): with the old 4.2 server running, `mongodump --port 27018
   --out ./backup-4.2`; start a new MongoDB 7/8 replica set on a new `--dbpath`; then
   `mongorestore --port <new-port> ./backup-4.2`. Use MongoDB Database Tools 100.x.
2. **In-place stepwise upgrade** (4.2 → 4.4 → 5.0 → 6.0 → 7.0, setting
   `featureCompatibilityVersion` at each step) on a copy of the data directory.

Never point a newer `mongod` at the only copy of an older data directory.
