import type { Page } from '@playwright/test'
import { expect, test } from './fixtures.ts'
import { besideListLevel, isDesktop, mainNav } from './layout.ts'

// During and right after a workout of a Plan, from a prepared Export file, with a scan of each
// state on a phone and on desktop (#158).

// A short phone, where the logging screen has the least room.
test.beforeEach(async ({ page }) => {
  if (!isDesktop(page)) await page.setViewportSize({ width: 412, height: 640 })
})

/** Noon on that day of January 2027: the 4th is a Monday. */
const at = (day: number) => new Date(2027, 0, day, 12).getTime()

const record = (id: string) => ({ id, createdAt: at(1), updatedAt: at(1), deletedAt: null })

/** Opens Home with a Plan of Skill 1 and Hypertrophy 1, whose Cycle is in that week. */
async function homeInWeek(page: Page, week: number) {
  const routines = ['Skill 1', 'Hypertrophy 1'].map((name, index) => ({
    ...record(`routine-${index}`),
    name,
    icon: index === 0 ? 'power' : 'strength',
    colour: index === 0 ? 1 : 3,
    prescriptions: ['row', 'pull'].map((exerciseId) => ({
      id: `prescription-${index}-${exerciseId}`,
      exerciseId,
      sets: { min: 2, max: 2 },
      amount: { min: 8, max: 12 },
      rest: { min: 90, max: 120 },
    })),
  }))
  const plan = {
    ...record('plan'),
    builtIn: 'plan',
    name: 'Front lever hypertrophy',
    weeks: 6,
    routines: [
      { routineId: 'routine-0', kind: 'skill' },
      { routineId: 'routine-1', kind: 'hypertrophy' },
    ],
    restRules: [{ after: 'hypertrophy', before: 'hypertrophy', fullDays: 1 }],
  }
  const file = {
    format: 'truebeta-export',
    formatVersion: 4,
    exportedAt: at(4),
    appVersion: '0.7.0',
    exercises: [
      { ...record('row'), name: 'Bodyweight row', measureType: 'reps' },
      { ...record('pull'), name: 'Pull-up', measureType: 'reps' },
    ],
    routines,
    sessions: [],
    plans: [plan],
    cycles: [{ ...record('cycle'), planId: 'plan', choice: { id: 'choice', week, at: at(1) } }],
  }

  await page.clock.setFixedTime(at(5))
  await page.goto('/settings')
  const choosing = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Open backup' }).click()
  await (
    await choosing
  ).setFiles({
    name: 'plan.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(file)),
  })
  await page.getByRole('button', { name: 'Merge' }).click()
  await expect(page.getByText('Backup merged')).toBeVisible()
  await mainNav(page).getByRole('link', { name: 'Home' }).click()
}

test('the Deload week says to go lighter, with the check button in view', async ({
  page,
  expectScreen,
}) => {
  await homeInWeek(page, 6)
  await page.getByRole('button', { name: 'Start Skill 1' }).click()
  const line = page.getByText('Deload week: go lighter too')
  const check = page.getByRole('button', { name: 'Log set' })

  await expect(line).toBeVisible()
  await expect(check).toBeInViewport({ ratio: 1 })
  await expectScreen('Bodyweight row')

  // The Rest timer takes room too.
  await check.click()
  await expect(page.getByRole('timer', { name: 'Rest timer' })).toBeVisible()
  await expect(line).toBeVisible()
  // From 1024 px the button is not held in view, and the ring alone fills this window.
  if (!isDesktop(page)) await expect(check).toBeInViewport({ ratio: 1 })
  await expectScreen('Pull-up')
})

test('after a skill workout one tap goes on with hypertrophy', async ({ page, expectScreen }) => {
  await homeInWeek(page, 2)
  await page.getByRole('button', { name: 'Start Skill 1' }).click()
  // 2 Sets of both Exercises: the last one leads to the summary.
  for (const next of ['Set 2, empty', 'Set 1, empty', 'Set 2, empty']) {
    await page.getByRole('button', { name: 'Log set' }).click()
    await expect(page.getByRole('button', { name: next })).toHaveAttribute('aria-current', 'true')
  }
  await page.getByRole('button', { name: 'Log set' }).click()

  const goOn = page.getByRole('button', { name: 'Go on with Hypertrophy 1' })
  await expect(goOn).toBeInViewport({ ratio: 1 })
  await expectScreen('Skill 1')
  if (!isDesktop(page)) {
    const done = page.getByRole('link', { name: 'Done' })
    await expect(done).toBeInViewport({ ratio: 1 })
    const above = (await goOn.boundingBox())!
    const home = (await done.boundingBox())!
    expect(above.y + above.height).toBeLessThanOrEqual(home.y)
    // Nothing that gets the focus lies behind the two rows of buttons.
    const note = page.getByRole('textbox', { name: 'Note' })
    await note.focus()
    const field = (await note.boundingBox())!
    expect(field.y + field.height).toBeLessThanOrEqual((await goOn.boundingBox())!.y)
  }

  await goOn.click()
  await expect(page.getByRole('button', { name: 'Log set' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 1, name: 'Bodyweight row' })).toBeVisible()

  // Going back, or loading it again, is not finishing again.
  await page.goBack()
  const summary = page.getByRole('heading', { level: besideListLevel(page), name: 'Skill 1' })
  await expect(summary).toBeVisible()
  await expect(goOn).toBeHidden()
  await page.reload()
  await expect(page.getByRole('list', { name: 'Logged', exact: true })).toBeVisible()
  await expect(goOn).toBeHidden()
})
