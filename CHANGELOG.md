# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project intends to follow
[Semantic Versioning](https://semver.org/) from its first release.

The "Development history" entries below summarize the work recorded in git before the first
release, when the project was called "The Ledger".

## [Unreleased]

## [0.1.0] - 2026-12-28

First open-source release.

### Security
- Session tokens carry audience and role claims, are verified against the database on every
  request and can be revoked through a per-account token version; password changes revoke
  other sessions. Admin and user sessions can no longer be interchanged.
- CSRF protection for state-changing API requests and Socket.IO handshakes, compatible with the
  split-origin deployment.
- Email verification for new accounts (`EMAIL_VERIFICATION`), enumeration-safe registration,
  resend and login responses. Email-based interview ownership requires a verified address.
- AI assistants now propose consequential actions (booking, rescheduling, cancelling, status
  changes, blocked time) and execute them only after the user confirms; tool output is treated
  as untrusted data; a daily AI request budget (`AI_DAILY_REQUEST_LIMIT`).
- ATS analysis redacts contact details, delimits resume text as untrusted input and adds
  fairness instructions.
- Only `http(s)` links are accepted and rendered for user-supplied URLs.
- Upload content is verified by file signature; storage path containment fixed.
- Request logs and production email logs no longer contain tokens, query strings or bodies.
- The public calendar and real-time events no longer expose recruiters' interview times.
- Legacy anonymous booking and guest AI chat are disabled by default
  (`LEGACY_GUEST_BOOKING_ENABLED`).
- Safety guards prevent the seed script from running against production or remote databases
  and tests from running against non-test databases.
- Dependencies updated to resolve all 21 `npm audit` advisories (server and client), including
  `nodemailer` 9 → 11 and `react-router-dom` 7.18.8.

### Added
- Account deletion with password confirmation (cancels interviews, withdraws applications,
  deletes resumes, anonymizes the account).
- Email verification pages and resend flows; account security section in Settings.
- RoundBridge brand: logo mark, wordmark, favicon, app icons, social preview image and
  metadata.
- Documentation set in `docs/`, community files, MIT license and third-party notices.
- GitHub Actions CI, Docker and Docker Compose setup.
- Client unit/component tests (Vitest, Testing Library) and end-to-end tests (Playwright).
- 32 additional backend tests (82 → 114), covering the security controls above and AI action
  confirmation.

### Changed
- Renamed from "The Ledger" to **RoundBridge**. Technical identifiers (cookies, database
  names, API routes, Socket.IO namespaces, calendar UIDs) are unchanged.
- MongoDB 4.4 or newer is now required (MongoDB Node.js driver 7.9).
- SMTP connections on port 465 use implicit TLS.
- `CLAUDE.md` now covers current architecture and rules; the full engineering history moved to
  `docs/history/`.

### Upgrade notes
- Admins must sign in again once after upgrading.
- Configure SMTP before enabling `EMAIL_VERIFICATION=required` in production, or set it to
  `optional`.
- Local MongoDB 4.2 data directories must be migrated (see `docs/database.md`).

## Development history (unreleased, as "The Ledger")

### 2026-07-29 — Recruitment platform and deployment fixes
- Recruitment platform with per-recruiter calendars, AI-driven booking and a production
  hardening pass (`5d44a2c`).
- Render build fix: TypeScript build packages moved to dependencies (`6e39e64`).
- Split-origin deployment support for Vercel + Render: `VITE_API_URL`, cross-site cookies,
  proxy trust (`d1cbf9a`).
- Project summary in `CLAUDE.md` updated on GitHub (`1375b3f`, `8fd4a17`).

### 2026-07-26 — Booking system and interview pivot
- Phases 1–14: foundation and app shell, domain model, availability engine, conflict-safe
  booking, real-time calendar, guest booking, admin workspace, notifications, accessibility,
  test coverage, security audit, production readiness, and the OpenRouter AI conversation layer.
- UI/UX polish pass.
- Transformation from appointment booking into an interview scheduling platform (`45fcf74`)
  and follow-up polish (`9625560`).

[Unreleased]: https://github.com/ajay-chauhan-324/roundbridge/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/ajay-chauhan-324/roundbridge/compare/8fd4a17...v0.1.0
