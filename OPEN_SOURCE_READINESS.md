# Open-source readiness tracker

Tracks the work to publish RoundBridge (formerly The Ledger) as an open-source project.
Statuses: PASS, FAIL, PARTIAL, BLOCKED, NOT VERIFIED, NOT APPLICABLE, IN PROGRESS.
Every PASS is backed by a check that was actually run; the evidence column says which.

Last updated: 2026-12-27 (local branch `rebrand/roundbridge`).

## Milestones

| # | Milestone | Status | Evidence / notes |
|---|---|---|---|
| M1 | Security remediation | PASS (local) | Local commit `1a15bbb` on `security/m1-hardening`; server 114/114 tests, typecheck, lint, build; client typecheck, lint, build. Production NOT patched (deployment needs approval). |
| M2 | Dependency security | PASS | `npm audit`: server 14 → 0, client 7 → 0; nodemailer 9 → 11 analyzed and smoke-tested; 114/114 tests on MongoDB 8.0.17. |
| M3 | RoundBridge rebrand | PASS | Mark, favicon, icons, OG image, wordmark component, metadata, UI strings, AI prompt, ICS PRODID; E2E brand checks; screenshots reviewed for public pages and authenticated candidate/recruiter workspaces (light/dark, desktop/mobile). |
| M4 | Documentation | PASS | README, CLAUDE.md, client README, `.env.example`, 11 `docs/` pages + history archive (verbatim, byte-checked), claims checked against code. |
| M5 | License and community | PASS | MIT LICENSE (ownership: all commits by the maintainer), THIRD_PARTY_NOTICES (dependency licenses inventoried; IBM Plex OFL-1.1 text included), community files, issue/PR templates (YAML validated). |
| M6 | CI | PARTIAL | `.github/workflows/ci.yml` + Dependabot written and YAML-validated; every step it runs was run locally and passed. Never executed on GitHub (requires push). Fixed a Linux-only bug: unquoted test glob skipped 1 of 11 server test files. |
| M7 | Docker | PARTIAL | Dockerfiles, compose, nginx, `.dockerignore` written; compose YAML validated; runtime stage simulated in a fresh copy (npm ci, build, `--omit=dev`, start, health 200). Docker not installed: images never built or run. |
| M8 | Frontend / E2E tests | PASS | Vitest + Testing Library: 69/69 (11 files); coverage 11.3% lines (critical flows targeted). Playwright mocked-API: 44/44 (22 tests x desktop + mobile). Real-backend E2E (local API + seeded MongoDB 8): 8/8. |
| M9 | Final verification | PASS | Full local re-run of all checks; publication plan prepared privately. |

## Decisions log

- **Branch base**: `rebrand/roundbridge` and `security/m1-hardening` start from `origin/master`
  (`8fd4a17`), keeping the maintainer's two web-UI commits; the full previous `CLAUDE.md` is
  archived verbatim in `docs/history/`.
- **Maintainer's uncommitted change** in `server/package.json` (whitespace, staged + unstaged)
  is preserved; it was excluded from the M1 commit. Later dependency/metadata edits to the
  same file sit on top of it in the working tree.
- **MongoDB 4.4+ required**: every patched MongoDB driver release (7.8+) dropped MongoDB 4.2.
  Security fix kept; tests verified on MongoDB 8.0.17. Local 4.2 data untouched.
- **No `engines` / `.nvmrc`** added: Render selects the Node version from them, which would be
  an unapproved production change. Requirement documented instead.
- **Security findings are not described in public files**; the private deployment plan lives
  outside version control (`.private/`, excluded via `.git/info/exclude`).
- **Calendar UIDs keep `@the-ledger` / `@theledger`** to avoid duplicate events.
- **Code comments citing `CLAUDE.md §N`** refer to the history archive's numbering (noted in
  `CLAUDE.md`) instead of rewriting 94 comments.

## Pending approvals (maintainer)

- Push / merge `security/m1-hardening` and deploy the urgent security patch (plan prepared
  privately).
- Production configuration: SMTP + `EMAIL_VERIFICATION`, `AI_DAILY_REQUEST_LIMIT`.
- Any further commits (only the M1 commit was approved).
- Enable GitHub private vulnerability reporting (repository Settings → Security).
- Repository rename to `roundbridge`, description, topics, visibility.
- Dedicated contact for Code of Conduct reports (currently the private reporting channel).
- Release `v0.1.0` (tag + GitHub release).
- OpenAI Codex for Open Source application (prepared, not submitted).
