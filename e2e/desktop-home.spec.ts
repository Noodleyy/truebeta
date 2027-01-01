import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures.ts'

// What only a browser can tell about Home on desktop: its columns are CSS. Firefox desktop runs it.

const day = 24 * 60 * 60 * 1000

const box = async (locator: Locator) => (await locator.boundingBox())!

const parts = (page: Page) => ({
  header: page.locator('main header'),
  routines: page.getByRole('list', { name: 'Routines' }),
  week: page.getByRole('list', { name: 'This week' }),
  newRoutine: page.getByRole('link', { name: 'New routine' }),
  emptySession: page.getByRole('button', { name: 'Start empty session' }),
})

async function saveRoutine(page: Page) {
  await page.goto('/routines/new')
  await page.getByRole('textbox', { name: 'Name' }).fill('Pull day')
  await page.getByRole('button', { name: 'Save routine' }).click()
  await expect(page.getByRole('button', { name: 'Start Pull day' })).toBeVisible()
}

test('the week and the actions, with their words, stand in 20rem beside the Routines', async ({
  page,
  expectScreen,
}) => {
  await page.setViewportSize({ width: 1024, height: 800 })
  await saveRoutine(page)
  await expectScreen('Home')
  const { header, routines, week, newRoutine, emptySession } = parts(page)

  const title = await box(header)
  const list = await box(routines)
  const first = await box(newRoutine)
  const second = await box(emptySession)
  // The aside ends where the header does, a gap of 1.5rem after the Routines.
  expect(first.width).toBe(320)
  expect(first.x + first.width).toBe(title.x + title.width)
  expect(first.x).toBe(list.x + list.width + 24)
  // Without a card both columns start right below the title, a gap of 1rem under it. The week's
  // card has 0.75rem around the week.
  expect(list.y).toBe(title.y + title.height + 16)
  expect((await box(week)).y - 12).toBe(list.y)
  expect(second).toMatchObject({ x: first.x, width: 320 })
  expect(second.y).toBeGreaterThanOrEqual(first.y + first.height)
  await expect(newRoutine.getByText('New routine')).toBeVisible()
  await expect(emptySession).toHaveText('Start empty session')

  // The last in the column of the Routines.
  await page.getByRole('link', { name: /^Front lever skill/ }).focus()
  await page.keyboard.press('Tab')
  await expect(newRoutine).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(emptySession).toBeFocused()
})

test('the backup card lies above both columns, over the full width', async ({
  page,
  expectScreen,
}) => {
  await saveRoutine(page)
  // More than the 30 days after which a backup is due.
  await page.clock.setFixedTime(Date.now() + 31 * day)
  await page.reload()
  const save = page.getByRole('button', { name: 'Save backup' })
  await expect(save).toBeVisible()
  await expectScreen('Home')
  const { header, routines, week } = parts(page)

  // The card: the block of the main area that holds the button and its warning.
  const card = await box(
    page
      .getByRole('main')
      .locator('div')
      .filter({ has: save })
      .filter({ hasText: 'The backup file is not encrypted.' })
      .last(),
  )
  expect(card.width).toBe((await box(header)).width)
  for (const below of [routines, week]) {
    expect((await box(below)).y).toBeGreaterThan(card.y + card.height)
  }
})

test('an empty Home stands beside the week and the actions', async ({ page, expectScreen }) => {
  await page.goto('/')
  await expect(page.getByText('Everything stays on this device.')).toBeVisible()
  await expectScreen('Home')
  const { newRoutine } = parts(page)

  const aside = await box(newRoutine)
  for (const beside of [
    page.getByRole('link', { name: 'Your first routine' }),
    page.getByRole('button', { name: 'Open backup' }),
    page.getByText('Everything stays on this device.'),
  ]) {
    const { x, width } = await box(beside)
    expect(x + width).toBeLessThan(aside.x)
  }
})
