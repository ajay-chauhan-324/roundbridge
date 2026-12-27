# RoundBridge client

React 19 + TypeScript + Vite 8 + Tailwind CSS 4 single-page app. See the root
[README](../README.md) for the project overview, [docs/architecture.md](../docs/architecture.md)
for how the client fits in, and [CLAUDE.md](../CLAUDE.md) for engineering rules.

## Commands

```bash
npm ci
npm run dev            # Vite dev server on http://localhost:5173 (proxies /api and /socket.io to :4000)
npm run typecheck      # tsc -b --noEmit
npm run lint           # oxlint
npm test               # Vitest + Testing Library
npm run test:coverage  # with coverage report
npm run test:e2e       # Playwright, mocked API (run `npx playwright install chromium` once)
npm run test:e2e:real  # Playwright against a real local API (see docs/development.md)
npm run build          # type-check and build to dist/
npm run preview        # serve the production build
```

`VITE_API_URL` (build time, optional) is the API origin when the client is hosted separately
from the server; see `.env.example`.

## Structure

```
src/
├── app/          # Routes (lazy-loaded pages) and the TanStack Query client
├── components/   # Layouts, UI primitives, brand mark (no feature logic)
├── features/     # One folder per domain: api/, components/, hooks/, pages/
├── hooks/        # Cross-feature hooks (e.g. useRealtimeInvalidation)
├── lib/          # apiClient, safeHref, brand constants, date helpers
├── styles/       # tokens.css (design tokens and dark theme), global.css
└── test/         # Test setup and helpers
e2e/              # Playwright tests with a mocked API (run in CI)
e2e-real/         # Optional Playwright tests against a real local API
public/           # favicon, brand assets, social preview image
```
