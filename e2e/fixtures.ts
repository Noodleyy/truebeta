import AxeBuilder from '@axe-core/playwright'
import { test as base, expect, type Page } from '@playwright/test'

export { expect }

/** An iPhone's first visit asks to install before anything else (docs/first-run-install-update.md). */
export async function goOnWithoutInstalling(page: Page) {
  // Of the projects, only Mobile Safari emulates an iPhone.
  if (!(await page.evaluate(() => navigator.userAgent.includes('iPhone')))) return
  await page.getByRole('button', { name: 'Continue without installing' }).click()
}

/** Waits until nothing moves any more, except for what never ends. */
async function animationsFinished(page: Page) {
  await page.evaluate(async () => {
    // What the page starts in answer to a change of a setting is there after a frame.
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    const running = () =>
      document
        .getAnimations()
        .filter(
          ({ effect, playState }) =>
            playState !== 'finished' && effect?.getComputedTiming().endTime !== Infinity,
        )
    // Again, because the end of one can start another. A cancelled one rejects.
    for (let animations = running(); animations.length > 0; animations = running()) {
      await Promise.allSettled(animations.map(({ finished }) => finished))
    }
  })
}

/**
 * Scans in light and dark, and in both Palettes. Only the colours differ between those, so the
 * other Palette is scanned for contrast only. It scans with reduced motion and when all movement has
 * ended, because colours halfway an animation have another contrast.
 */
export async function expectNoAxeViolations(page: Page) {
  const wasDark = await page.evaluate(() => matchMedia('(prefers-color-scheme: dark)').matches)
  const wasReduced = await page.evaluate(
    () => matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const chosen = await page.evaluate(() => document.documentElement.dataset.palette ?? 'sunset')
  const other = chosen === 'sunset' ? 'pastel' : 'sunset'
  const usePalette = (palette: string) =>
    page.evaluate((name) => void (document.documentElement.dataset.palette = name), palette)

  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    for (const palette of [chosen, other]) {
      await usePalette(palette)
      // A change of colour scheme or Palette can start movement too.
      await animationsFinished(page)
      const axe = new AxeBuilder({ page })
      if (palette !== chosen) axe.withRules(['color-contrast'])
      const { violations } = await axe.analyze()
      expect(violations, `axe violations in ${palette}, ${colorScheme}`).toEqual([])
    }
    await usePalette(chosen)
  }
  await page.emulateMedia({
    colorScheme: wasDark ? 'dark' : 'light',
    reducedMotion: wasReduced ? 'reduce' : 'no-preference',
  })
}

/**
 * Every test imports `test` from here: it fails on any CSP violation.
 * `expectScreen` waits for a screen and scans it with axe in light and dark, in both Palettes;
 * use it for every screen a test visits (docs/testing.md), with the level of its heading where that is
 * not 1, and `expectSheet` for every bottom sheet.
 */
export const test = base.extend<{
  cspViolations: string[]
  expectScreen: (title: string, level?: number) => Promise<void>
  expectSheet: (title: string) => Promise<void>
}>({
  cspViolations: [
    async ({ page }, use) => {
      const violations: string[] = []
      await page.exposeFunction('reportCspViolation', (violation: string) => {
        violations.push(violation)
      })
      await page.addInitScript(() => {
        document.addEventListener('securitypolicyviolation', (event) => {
          const { reportCspViolation } = window as unknown as {
            reportCspViolation: (violation: string) => void
          }
          reportCspViolation(`${event.violatedDirective} blocked ${event.blockedURI}`)
        })
      })
      page.on('console', (message) => {
        if (/content.security.policy/i.test(message.text())) violations.push(message.text())
      })

      await use(violations)

      expect(violations, 'CSP violations').toEqual([])
    },
    { auto: true },
  ],
  expectScreen: async ({ page }, use) => {
    await use(async (title, level = 1) => {
      await expect(page.getByRole('heading', { level, name: title })).toBeVisible()
      await expectNoAxeViolations(page)
    })
  },
  expectSheet: async ({ page }, use) => {
    await use(async (title) => {
      await expect(page.getByRole('dialog', { name: title })).toBeVisible()
      await expectNoAxeViolations(page)
    })
  },
})
