# Contributing to RoundBridge

Thank you for your interest in improving RoundBridge. This guide explains how to set up the
project, what we expect from a change and how reviews work. By participating you agree to the
[Code of Conduct](CODE_OF_CONDUCT.md).

## Ways to contribute

- Report bugs and propose features with the issue templates.
- Improve documentation, accessibility, tests and error messages.
- Pick an issue labeled `good first issue` or `help wanted`. Comment before starting larger
  work so we can agree on the approach.
- Security issues go through [`SECURITY.md`](SECURITY.md), never public issues.

## Development setup

Follow [`docs/development.md`](docs/development.md) (native or Docker). In short: Node.js
`^20.19.0 || >=22.12.0`, MongoDB 4.4+ as a replica set, then `npm ci` and `npm run dev` in
`server/` and `client/`.

## Making a change

1. Fork the repository and create a branch from `master`
   (`fix/short-description`, `feat/short-description`, `docs/short-description`).
2. Read [`CLAUDE.md`](CLAUDE.md) for architecture and engineering rules, and the relevant
   `docs/` page for the area you are changing.
3. Keep the change focused. Reuse existing services, hooks and components; business logic
   belongs in `server/src/services/`, controllers stay thin, and all validation that matters
   happens on the server.
4. Add or update tests:
   - server behavior → `node:test` tests next to the code or in `server/src/test/`;
   - client behavior → Vitest + Testing Library tests next to the component;
   - user-visible flows → Playwright tests in `client/e2e/` where practical.
   Use synthetic data only, and clean up only what your test created.
5. Run the full check locally:

   ```bash
   cd server && npm run typecheck && npm run lint && npm test && npm run build
   cd client && npm run typecheck && npm run lint && npm test && npm run build
   ```

6. Update documentation and `CHANGELOG.md` (under "Unreleased") when behavior changes.
7. Open a pull request using the template. Describe what changed, why, and how you verified it.

## Pull request expectations

- CI must pass (typecheck, lint, tests, builds and dependency audit).
- No secrets, personal data or real candidate information in code, fixtures, screenshots or
  logs.
- New dependencies need a short justification: what it replaces, maintenance status, license
  and size. Licenses must be compatible with MIT.
- UI changes should keep light and dark themes, keyboard access and responsive layouts
  working; include before/after screenshots.
- Do not rename compatibility-sensitive identifiers (cookies, database names, API routes,
  Socket.IO namespaces, calendar UIDs) without a migration plan.

## Commit messages

Use short, imperative subject lines (for example "Fix reschedule conflict message"), with a
body explaining why when it is not obvious. Reference issues with `Fixes #123`.

## Licensing

RoundBridge is MIT licensed. By submitting a contribution you agree that it is licensed under
the [MIT License](LICENSE) and that you have the right to submit it.

## Questions

See [`SUPPORT.md`](SUPPORT.md).
