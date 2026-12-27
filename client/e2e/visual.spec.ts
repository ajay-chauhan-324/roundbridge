import { mockApi, test, unauthenticated } from './fixtures'

/**
 * Captures screenshots of key public screens in both themes for manual review of the
 * rebrand (saved under test-results/screenshots/). Not a pixel-diff test.
 */
for (const theme of ['light', 'dark'] as const) {
  test.describe(`${theme} theme screenshots`, () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript((value) => localStorage.setItem('theme', value), theme)
      await mockApi(page, { 'GET /auth/me': unauthenticated, 'GET /jobs': { body: { jobs: [], total: 0, page: 1, limit: 20 } } })
    })

    for (const [name, path] of [['landing', '/'], ['login', '/login'], ['register', '/register']] as const) {
      test(`${name}`, async ({ page }, testInfo) => {
        await page.goto(path)
        await page.waitForLoadState('networkidle')
        await page.screenshot({ path: `test-results/screenshots/${testInfo.project.name}-${theme}-${name}.png`, fullPage: name !== 'landing' })
      })
    }
  })
}
