import { defineConfig, devices } from '@playwright/test'

const PORT = 4173

/**
 * Optional end-to-end run against a REAL local API and database (not part of CI).
 * Prerequisites (see docs/development.md, "Real-backend E2E"):
 *   - the API on http://localhost:4000 with NODE_ENV=development, no SMTP, and
 *     CLIENT_ORIGIN=http://127.0.0.1:4173, writing its console output to E2E_SERVER_LOG;
 *   - a disposable local database seeded with `npm run seed:dev`.
 * `vite preview` proxies /api and /socket.io to :4000 (vite.config.ts).
 */
export default defineConfig({
  testDir: './e2e-real',
  outputDir: './test-results/real',
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: { baseURL: `http://127.0.0.1:${PORT}`, trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: `npx vite preview --port ${PORT} --strictPort --host 127.0.0.1`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: true,
    timeout: 60_000,
  },
})
