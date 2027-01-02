import type { Page } from '@playwright/test'
import { expect, test } from './fixtures.ts'
import { createExercise } from './layout.ts'

// [DEBUG-h4] Temporary: which step before it makes the runner's Firefox take the hover away.
async function save(page: Page, { exercise = true, keys = false, name = 'Pull day' } = {}) {
  await page.goto('/routines/new')
  await page.getByRole('textbox', { name: 'Name' }).fill(name)
  if (exercise) {
    await page.getByRole('button', { name: 'Add exercise' }).click()
    await page.getByRole('textbox', { name: 'New exercise' }).fill('Pull-up')
    await createExercise(page)
  }
  const button = page.getByRole('button', { name: 'Save routine' })
  await (keys ? button.press('Enter') : button.click())
  await expect(page.getByRole('heading', { level: 1, name: 'Home' })).toBeVisible()
}

/** Whether the element at a point still has the hover 300 ms after the mouse arrived. */
async function held(page: Page, x: number, y: number) {
  await page.mouse.move(1, 1)
  await page.evaluate(() => {
    const exits: string[] = []
    Object.assign(window, { exits })
    window.onmouseout = (event) => {
      if (!event.relatedTarget) exits.push(`${event.clientX},${event.clientY}`)
    }
  })
  await page.mouse.move(x, y)
  await page.waitForTimeout(300)
  return page.evaluate(
    ([px, py]) => {
      const element = document.elementFromPoint(px!, py!)
      const exits = (window as unknown as { exits: string[] }).exits.length
      return `${px},${py}:${element?.closest('a, button')?.matches(':hover') ? 'H' : element?.matches(':hover') ? 'h' : '-'}${exits || ''}`
    },
    [x, y],
  )
}

async function grid(page: Page) {
  const points = [
    [330, 132],
    [558, 132],
    [780, 132],
    [558, 110],
    [558, 160],
    [558, 250],
    [558, 400],
    [1036, 132],
    [558, 600],
  ]
  const out: string[] = []
  for (const [x, y] of points) out.push(await held(page, x!, y!))
  return out.join(' ')
}

const flows: [string, (page: Page) => Promise<unknown>][] = [
  ['full', (page) => save(page)],
  ['name-only', (page) => save(page, { exercise: false })],
  ['save-by-key', (page) => save(page, { keys: true })],
  [
    'then-wait-10s',
    async (page) => {
      await save(page)
      await page.waitForTimeout(10_000)
    },
  ],
  [
    'then-history-and-back',
    async (page) => {
      await save(page)
      await page.getByRole('link', { name: 'History' }).click()
      await page.getByRole('link', { name: 'Home' }).click()
    },
  ],
  [
    'then-goto-home',
    async (page) => {
      await save(page)
      await page.goto('/')
    },
  ],
  [
    'then-resize',
    async (page) => {
      await save(page)
      await page.setViewportSize({ width: 1279, height: 720 })
    },
  ],
]

for (const [flow, act] of flows) {
  for (let run = 1; run <= 2; run++) {
    test(`probe ${flow} ${run}`, async ({ page }, info) => {
      test.skip(info.project.name !== 'firefox-desktop')
      await act(page)
      await expect(page.getByRole('link', { name: /^Pull day/ })).toBeVisible()
      console.log(`[DEBUG-h4] ${flow} ${run}: ${await grid(page)}`)
    })
  }
}
