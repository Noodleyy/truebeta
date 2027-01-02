import type { Locator, Page } from '@playwright/test'
import { test } from './fixtures.ts'

// [DEBUG-h2] Temporary: a page without the app, and what brings the hover back.
const page1 = `<!doctype html><style>a,button{display:block;width:500px;height:60px;margin:40px}
a:hover,button:hover{background:linear-gradient(red,red)}</style>
<a href="/somewhere">link one</a><a href="/elsewhere">link two</a><button>button</button>
<p style="height:60px">no link</p>`

async function sample(target: Locator) {
  const samples: string[] = []
  for (let i = 0; i < 6; i++) {
    samples.push((await target.evaluate((element) => element.matches(':hover'))) ? 'H' : '-')
    await target.page().waitForTimeout(100)
  }
  return samples.join('')
}

async function steps(page: Page) {
  const [one, two] = [page.getByText('link one'), page.getByText('link two')]
  const button = page.getByRole('button')
  const out: string[] = []
  const step = async (name: string, target: Locator, act: () => Promise<unknown>) => {
    await act()
    out.push(`${name}=${await sample(target)}`)
  }
  await step('first-link', one, () => one.hover())
  await step('same-again', one, () => one.hover())
  await step('one-px', one, () => one.hover({ position: { x: 100, y: 20 } }))
  await step('other-link', two, () => two.hover())
  await step('button', button, () => button.hover())
  await step('text-then-link', one, async () => {
    await page.getByText('no link').hover()
    await page.waitForTimeout(1000)
    await one.hover()
  })
  await step('third-time', one, () => one.hover({ position: { x: 60, y: 30 } }))
  return out.join(' ')
}

for (let run = 1; run <= 6; run++) {
  test(`probe plain ${run}`, async ({ page }, info) => {
    test.skip(info.project.name !== 'firefox-desktop')
    await page.goto('about:blank')
    await page.setContent(page1)
    console.log(`[DEBUG-h2] link-first ${run}: ${await steps(page)}`)
  })
  test(`probe plain button first ${run}`, async ({ page }, info) => {
    test.skip(info.project.name !== 'firefox-desktop')
    await page.goto('about:blank')
    await page.setContent(page1)
    const button = page.getByRole('button')
    await button.hover()
    const first = await sample(button)
    console.log(`[DEBUG-h2] button-first ${run}: button=${first} then ${await steps(page)}`)
  })
}
