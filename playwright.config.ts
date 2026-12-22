import { defineConfig, devices } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4173'

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // Playwright's default is '50%' of the cores: 1 worker on the 2-core CI runner.
  workers: process.env.CI ? 2 : '50%',
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL, trace: 'retain-on-failure' },
  // Always the production build: the CSP is only sent there (docs/testing.md).
  webServer: {
    command: 'npm run build && npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
    url: baseURL,
    reuseExistingServer: false,
  },
  projects: [
    { name: 'firefox-desktop', use: devices['Desktop Firefox'] },
    {
      name: 'firefox-narrow',
      use: { ...devices['Desktop Firefox'], viewport: { width: 390, height: 844 } },
    },
    { name: 'mobile-chrome', use: devices['Pixel 7'] },
    // Smoke test only (docs/testing.md).
    { name: 'mobile-safari', use: devices['iPhone 15'], grep: /@smoke/ },
  ],
})
