import type { Page } from '@playwright/test'
import { expect, test } from './fixtures.ts'
import { createExercise } from './layout.ts'

// [DEBUG-h5] Temporary: the same with Firefox's link status bar held off.
test.use({ launchOptions: { firefoxUserPrefs: { 'browser.overlink-delay': 10_000_000 } } })

const plain = (long: string) =>
  `<!doctype html><style>a{display:block;width:500px;height:60px;margin:40px}</style>
<a href="/short">link one</a><a href="${long}">link two</a>`

/** Whether the element at a point still has the hover 300 ms after the mouse arrived. */
async function held(page: Page, x: number, y: number) {
  await page.mouse.move(1, 1)
  await page.mouse.move(x, y)
  await page.waitForTimeout(300)
  const hovered = await page.evaluate(
    ([px, py]) => !!document.elementFromPoint(px!, py!)?.closest('a')?.matches(':hover'),
    [x, y],
  )
  return hovered ? 'H' : '-'
}

for (let run = 1; run <= 5; run++) {
  test(`probe app nobar ${run}`, async ({ page }, info) => {
    test.skip(info.project.name !== 'firefox-desktop')
    await page.goto('/routines/new')
    await page.getByRole('textbox', { name: 'Name' }).fill('Pull day')
    await page.getByRole('button', { name: 'Add exercise' }).click()
    await page.getByRole('textbox', { name: 'New exercise' }).fill('Pull-up')
    await createExercise(page)
    await page.getByRole('button', { name: 'Save routine' }).click()
    await expect(page.getByRole('link', { name: /^Pull day/ })).toBeVisible()
    const out = [await held(page, 330, 132), await held(page, 558, 132)]
    console.log(`[DEBUG-h5] app nobar ${run}: ${out.join('')}`)
  })

  for (const [kind, long] of [
    ['short', '/other'],
    ['long', `/${'long-'.repeat(12)}`],
  ] as const) {
    test(`probe plain ${kind} nobar ${run}`, async ({ page }, info) => {
      test.skip(info.project.name !== 'firefox-desktop')
      await page.route('**/plain', (route) =>
        route.fulfill({ contentType: 'text/html', body: plain(long) }),
      )
      await page.goto('/plain')
      // Rest on the first link, as after a click that brought a link under the mouse.
      await page.mouse.move(200, 70)
      await page.waitForTimeout(1000)
      const two = (await page.getByText('link two').boundingBox())!
      const y = two.y + 30
      const out = [await held(page, 200, y), await held(page, 300, y)]
      console.log(`[DEBUG-h5] plain ${kind} nobar ${run}: ${out.join('')}`)
    })
  }
}
