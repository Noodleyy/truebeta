import type { Page } from '@playwright/test'
import { expect, test } from './fixtures.ts'
import { besideListLevel } from './layout.ts'

// A Deload week and two ranges in Progress, from a prepared Export file: the open dots, the buttons
// for the ranges, and a scan of each state on a phone and on desktop.

const light = { min: 8, max: 12 }
const heavy = { min: 1, max: 5 }

const at = (day: number) => new Date(2026, 2, day, 10).getTime()
const record = (id: string, time: number) => ({
  id,
  createdAt: time,
  updatedAt: time,
  deletedAt: null,
})

const exerciseId = '0b9a3f0e-1c1e-4a58-9d55-3a0f6f0a1a01'

/** A Session on a day of March 2026 with one Set of Row. */
const session = (day: number, reps: number, amount: typeof light, deload = false) => {
  const id = (kind: number) =>
    `3e6d6a3b-4f4b-4d8b-${kind}a88-6d3c9c3d4d${String(day).padStart(2, '0')}`
  return {
    ...record(id(6), at(day)),
    startedAt: at(day),
    note: '',
    routineId: null,
    ...(deload && { deload: true }),
    prescriptions: [{ id: id(7), exerciseId, sets: { min: 1, max: 1 }, amount }],
    exercises: [
      {
        id: id(8),
        exerciseId,
        prescriptionId: id(7),
        sets: [{ measureType: 'reps', value: reps }],
      },
    ],
  }
}

const backup = {
  format: 'truebeta-export',
  formatVersion: 4,
  exportedAt: at(31),
  appVersion: '0.7.0',
  exercises: [{ ...record(exerciseId, at(1)), name: 'Row', measureType: 'reps' }],
  routines: [],
  sessions: [
    session(2, 10, light),
    session(4, 3, heavy),
    session(9, 11, light),
    session(16, 4, light, true),
    session(23, 12, light),
  ],
  plans: [],
  cycles: [],
}

async function openBackup(page: Page) {
  await page.goto('/settings')
  const choosing = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Open backup' }).click()
  await (
    await choosing
  ).setFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup)),
  })
  await page.getByRole('button', { name: 'Merge' }).click()
  await expect(page.getByText('Backup merged')).toBeVisible()
}

/** In px, from the middle of each dot to the nearest place on the line. */
const distancesToLine = (page: Page, dots: string) =>
  page.locator('.recharts-line-curve[stroke="var(--color-accent)"]').evaluate((line, selector) => {
    const path = line as SVGPathElement
    const along = Array.from({ length: 2001 }, (_, step) =>
      path.getPointAtLength((path.getTotalLength() * step) / 2000),
    )
    return [...path.ownerSVGElement!.querySelectorAll<SVGCircleElement>(selector)].map((dot) =>
      Math.min(
        ...along.map(({ x, y }) => Math.hypot(x - dot.cx.baseVal.value, y - dot.cy.baseVal.value)),
      ),
    )
  }, dots)

const open = '.recharts-line-dot[fill="var(--color-card)"]'
const filled = '.recharts-line-dot[fill="var(--color-accent)"]'

test('a Deload week stands apart from the line, and one range can be looked at', async ({
  page,
  expectScreen,
}) => {
  // Many axe scans, each in light and dark.
  test.slow()
  await openBackup(page)
  await page.getByRole('link', { name: 'Progress' }).click()
  await expect(page.getByRole('link', { name: /Row/ })).toContainText('12 reps')
  await expectScreen('Progress')
  await page.getByRole('link', { name: /Row/ }).click()

  const chart = page.getByRole('figure', { name: 'Row, best Set per Session' })
  const all = page.getByRole('button', { name: 'All', exact: true })
  const lightRange = page.getByRole('button', { name: '8–12 reps' })
  await expect(all).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: '1–5 reps' })).toBeVisible()
  await expect(chart.locator(filled)).toHaveCount(4)
  await expect(chart.locator(open)).toHaveCount(1)
  await expectScreen('Row', besideListLevel(page))

  await lightRange.click()
  await expect(lightRange).toHaveAttribute('aria-pressed', 'true')
  await expect(all).toHaveAttribute('aria-pressed', 'false')
  await expect(chart.locator(filled)).toHaveCount(3)
  await expect(chart.locator(open)).toHaveCount(1)
  // One line in one piece, from the week before to the one after, with every other result on it.
  const line = chart.locator('.recharts-line-curve[stroke="var(--color-accent)"]')
  await expect(line).toHaveCount(1)
  expect((await line.getAttribute('d'))!.match(/M/g)).toHaveLength(1)
  for (const distance of await distancesToLine(page, filled)) expect(distance).toBeLessThan(2)
  for (const distance of await distancesToLine(page, open)) expect(distance).toBeGreaterThan(20)
  await expectScreen('Row', besideListLevel(page))

  // The arrow keys walk through the Sessions, to the third.
  await chart.getByRole('application').focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await expect(chart.getByText('Deload week')).toBeVisible()
  await expectScreen('Row', besideListLevel(page))

  await page.getByRole('button', { name: 'Show table' }).click()
  await expect(page.getByRole('row')).toHaveCount(5)
  await expect(page.getByRole('row', { name: /Deload week/ })).toContainText('4')
  await expectScreen('Row', besideListLevel(page))

  await page.getByRole('button', { name: '1–5 reps' }).click()
  await expect(page.getByRole('row')).toHaveCount(2)
})
