import { expect, expectNoAxeViolations, test } from './fixtures.ts'
import { createExercise } from './layout.ts'

// [DEBUG-h7] Temporary: when the hover goes, over 2.5 seconds.
test.use({ launchOptions: { firefoxUserPrefs: { 'browser.overlink-delay': 10_000_000 } } })

for (let run = 1; run <= 4; run++) {
  test(`probe nobar-noaxe-is-default-axe ${run}`, async ({ page }, info) => {
    test.skip(info.project.name !== 'firefox-desktop')
    await page.goto('/routines/new')
    await page.getByRole('textbox', { name: 'Name' }).fill('Pull day')
    await page.getByRole('button', { name: 'Add exercise' }).click()
    await page.getByRole('textbox', { name: 'New exercise' }).fill('Pull-up')
    await createExercise(page)
    await page.getByRole('button', { name: 'Save routine' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Home' })).toBeVisible()
    await expectNoAxeViolations(page)
    const link = page.getByRole('link', { name: /^Pull day/ })
    await expect(link).toBeVisible()
    await page.evaluate(() => {
      const exits: number[] = []
      Object.assign(window, { exits, since: performance.now() })
      window.onmouseout = (event) => {
        const { since } = window as unknown as { since: number }
        if (!event.relatedTarget) exits.push(Math.round(performance.now() - since))
      }
    })
    await page.mouse.move(1, 1)
    await link.hover()
    let samples = ''
    for (let sample = 0; sample < 25; sample++) {
      samples += (await link.evaluate((element) => element.matches(':hover'))) ? 'H' : '-'
      await page.waitForTimeout(100)
    }
    const exits = await page.evaluate(() => (window as unknown as { exits: number[] }).exits)
    console.log(
      `[DEBUG-h7] nobar-noaxe-is-default-axe ${run}: ${samples} exits at ${exits.join(',')}`,
    )
  })
}
