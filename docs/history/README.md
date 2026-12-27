# Project history

RoundBridge was developed as "The Ledger" and pivoted twice before being renamed. These files
preserve that history verbatim; they describe the project as it was at the time and may
contradict the current implementation. For current behavior, read the top-level `CLAUDE.md`,
`README.md` and `docs/`.

| File | What it is |
|---|---|
| [`CLAUDE-engineering-history.md`](CLAUDE-engineering-history.md) | The complete engineering specification as of commit `d1cbf9a` (1,912 lines, byte-for-byte, original CRLF line endings): operating rules, product vision, design system rationale, booking domain, AI architecture and security, development phases 1–13, the recruitment pivot (§36), per-recruiter calendars and AI-driven booking (§37), and the production readiness audit (§38). |
| [`CLAUDE-summary-2026-07-29.md`](CLAUDE-summary-2026-07-29.md) | The short project summary that replaced the specification on GitHub on 2026-07-29 (commits `1375b3f`, `8fd4a17`), verbatim. Some of its technology claims (React Hook Form, client-side Zod, Framer Motion, analytics, retry mechanisms) did not match the code; see the current `CLAUDE.md`. |
| [`README-the-ledger-2026-07-29.md`](README-the-ledger-2026-07-29.md) | The README before the RoundBridge rename, verbatim. |

## Timeline

1. **The Ledger — smart appointment booking** (phases 1–13): a single-tenant booking product
   with a "time canvas" UI, an AI booking assistant, guest manage links and an admin workspace.
2. **Recruitment pivot** (§36): jobs, applications, interview pipelines, ATS analysis, the
   recruiter workspace and the WebRTC meeting room. The admin workspace and guest booking
   flow were kept as legacy surfaces.
3. **Per-recruiter calendars and AI-driven booking** (§37): each recruiter owns a calendar;
   the candidate AI assistant became the primary booking workflow.
4. **Production readiness audit** (§38) and deployment fixes for the split Vercel/Render
   setup.
5. **RoundBridge** (2026-12): security hardening ahead of open-sourcing (email verification,
   session revocation, CSRF protection, AI action confirmation, account deletion), dependency
   updates, rename to RoundBridge, documentation, CI, Docker and frontend tests. See
   `CHANGELOG.md`.

Git history remains the authoritative record of every change.
