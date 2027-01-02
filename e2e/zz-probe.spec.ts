import { expect, expectNoAxeViolations, test } from './fixtures.ts'
import { createExercise } from './layout.ts'

// [DEBUG-h1] Temporary: what takes the hover away on the runner's Firefox.
for (const variant of ['base', 'no-axe', 'mouse-away-first']) {
  for (let run = 1; run <= 8; run++) {
    test(`probe ${variant} ${run}`, async ({ page }, info) => {
      test.skip(info.project.name !== 'firefox-desktop')
      await page.addInitScript(() => {
        const log: string[] = []
        Object.assign(window, { probeLog: log })
        const name = (node: EventTarget | null) =>
          node instanceof Element
            ? `${node.tagName}[${(node.getAttribute('href') ?? node.textContent ?? '').slice(0, 14)}]`
            : String(node)
        for (const type of ['mouseover', 'mouseout', 'mousemove', 'mouseenter', 'mouseleave']) {
          document.addEventListener(
            type,
            (event) => {
              const e = event as MouseEvent
              if ((type === 'mouseenter' || type === 'mouseleave') && e.target !== document) return
              log.push(
                `${Math.round(performance.now())} ${type} ${e.clientX},${e.clientY} ${name(e.target)} from/to ${name(e.relatedTarget)}`,
              )
            },
            true,
          )
        }
      })
      await page.goto('/routines/new')
      await page.getByRole('textbox', { name: 'Name' }).fill('Pull day')
      await page.getByRole('button', { name: 'Add exercise' }).click()
      await page.getByRole('textbox', { name: 'New exercise' }).fill('Pull-up')
      await createExercise(page)
      await page.getByRole('button', { name: 'Save routine' }).click()
      await expect(page.getByRole('heading', { level: 1, name: 'Home' })).toBeVisible()
      if (variant !== 'no-axe') await expectNoAxeViolations(page)
      const link = page.getByRole('link', { name: /^Pull day/ })
      await link.boundingBox()
      await page.mouse.move(1, 1)
      if (variant === 'mouse-away-first') await page.waitForTimeout(1500)
      const start = await page.evaluate(() => Math.round(performance.now()))
      await link.hover()
      const samples: string[] = []
      for (let sample = 0; sample < 12; sample++) {
        samples.push(
          await link.evaluate(
            (element) =>
              `${element.matches(':hover') ? 'H' : '-'}${getComputedStyle(element).backgroundImage === 'none' ? '-' : 'S'}`,
          ),
        )
        await page.waitForTimeout(100)
      }
      const log = await page.evaluate(() => (window as unknown as { probeLog: string[] }).probeLog)
      console.log(
        [
          `[DEBUG-h1] ${variant} ${run} hover at ${start}: ${samples.join(' ')}`,
          ...log.slice(-14).map((line) => `[DEBUG-h1]   ${line}`),
        ].join('\n'),
      )
    })
  }
}
