import { createHash } from 'node:crypto'
import { defineConfig, devices } from '@playwright/test'

// Each checkout gets a port of its own, from its path. On a shared port, a run could silently test
// the build of another worktree (docs/testing.md).
const pathHash = createHash('sha256')
  .update(import.meta.dirname.toLowerCase())
  .digest()
const port = 20_000 + (pathHash.readUInt32BE() % 10_000)
const baseURL = `http://127.0.0.1:${port}`

// What only the desktop layout has. The projects of a phone width skip them.
const desktopSpecs = /desktop-.*\.spec\.ts/

// On a CI runner, Firefox's own bar for a link's address and its own tooltips took the hover away
// from what is under the mouse (docs/testing.md). The app's tooltips are not Firefox's.
const firefox = {
  ...devices['Desktop Firefox'],
  launchOptions: {
    firefoxUserPrefs: {
      // So long that the bar does not show during a test.
      'browser.overlink-delay': 10_000_000,
      'browser.chrome.toolbar_tips': false,
    },
  },
}

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  // A test that needs movement asks for it itself (docs/testing.md).
  use: { baseURL, trace: 'retain-on-failure', reducedMotion: 'reduce' },
  // Always the production build: the CSP is only sent there (docs/testing.md).
  webServer: {
    command: `npm run build && npm run preview -- --host 127.0.0.1 --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: false,
  },
  // CI runs these in separate jobs: add a new project to the matrix in ci.yml too.
  projects: [
    // Offline tests run only in Chromium (docs/testing.md).
    { name: 'firefox-desktop', use: firefox, grepInvert: /@offline|@touch/ },
    {
      name: 'firefox-narrow',
      use: { ...firefox, viewport: { width: 390, height: 844 } },
      grepInvert: /@offline/,
      testIgnore: desktopSpecs,
    },
    { name: 'mobile-chrome', use: devices['Pixel 7'], testIgnore: desktopSpecs },
    // Smoke tests only (docs/testing.md).
    { name: 'mobile-safari', use: devices['iPhone 15'], grep: /@smoke/, testIgnore: desktopSpecs },
    // And the touch tests: it is the one browser here that can be a touch screen at desktop width.
    { name: 'desktop-chrome', use: devices['Desktop Chrome'], grep: /@smoke|@touch/ },
    { name: 'desktop-safari', use: devices['Desktop Safari'], grep: /@smoke/ },
  ],
})
