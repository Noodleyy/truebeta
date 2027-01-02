import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures.ts'
import { createExercise } from './layout.ts'

// [DEBUG-h3] Temporary: which hovers the runner's Firefox takes away, and what brings them back.
const plain = `<!doctype html><style>a,button{display:block;width:500px;height:60px;margin:40px}</style>
<a href="/somewhere">link one</a><a href="/elsewhere">link two</a>`

async function sample(target: Locator) {
  const samples: string[] = []
  for (let i = 0; i < 5; i++) {
    samples.push((await target.evaluate((element) => element.matches(':hover'))) ? 'H' : '-')
    await target.page().waitForTimeout(100)
  }
  return samples.join('')
}

async function hovers(page: Page, targets: [string, Locator][]) {
  const out: string[] = []
  for (const [name, target] of targets) {
    await page.mouse.move(1, 1)
    await target.hover()
    out.push(`${name}=${await sample(target)}`)
    await target.hover({ position: { x: 20, y: 20 } })
    out.push(`moved=${await sample(target)}`)
  }
  return out.join(' ')
}

for (let run = 1; run <= 5; run++) {
  test(`probe plain http ${run}`, async ({ page }, info) => {
    test.skip(info.project.name !== 'firefox-desktop')
    await page.route('**/plain', (route) =>
      route.fulfill({ contentType: 'text/html', body: plain }),
    )
    await page.goto('/plain')
    const out = await hovers(page, [
      ['one', page.getByText('link one')],
      ['two', page.getByText('link two')],
      ['one-again', page.getByText('link one')],
    ])
    console.log(`[DEBUG-h3] plain ${run}: ${out}`)
  })

  test(`probe app ${run}`, async ({ page }, info) => {
    test.skip(info.project.name !== 'firefox-desktop')
    await page.goto('/routines/new')
    await page.getByRole('textbox', { name: 'Name' }).fill('Pull day')
    await page.getByRole('button', { name: 'Add exercise' }).click()
    await page.getByRole('textbox', { name: 'New exercise' }).fill('Pull-up')
    await createExercise(page)
    await page.getByRole('button', { name: 'Save routine' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Home' })).toBeVisible()
    const targets = (): [string, Locator][] => [
      ['routine', page.getByRole('link', { name: /^Pull day/ })],
      ['start', page.getByRole('button', { name: 'Start Pull day' })],
      ['history', page.getByRole('link', { name: 'History' })],
      ['routine-again', page.getByRole('link', { name: /^Pull day/ })],
    ]
    console.log(`[DEBUG-h3] app-saved ${run}: ${await hovers(page, targets())}`)
    await page.mouse.move(1, 1)
    await page.reload()
    await expect(page.getByRole('link', { name: /^Pull day/ })).toBeVisible()
    console.log(`[DEBUG-h3] app-reloaded ${run}: ${await hovers(page, targets())}`)
  })
}
