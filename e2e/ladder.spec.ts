import { expect, test } from './fixtures.ts'
import {
  closeLadder,
  createExercise,
  dragWithMouse,
  expectEditing,
  finishPrescription,
  openLadder,
} from './layout.ts'

test('a Progression ladder is made, put in order and logged', async ({
  page,
  expectScreen,
  expectSheet,
}) => {
  // Many axe scans, each in light and dark.
  test.slow()

  await page.goto('/routines/new')
  await page.getByRole('textbox', { name: 'Name' }).fill('Levers')
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await page.getByRole('textbox', { name: 'New exercise' }).fill('Front lever')
  await page.getByRole('radio', { name: 'Seconds' }).check()
  await createExercise(page)
  await page.getByRole('button', { name: /^Front lever/ }).click()
  await openLadder(page)
  const expectLadder = () => expectEditing(page, 'Progression steps', { expectScreen, expectSheet })
  await expectLadder()

  const steps = page.getByRole('list', { name: 'Steps' }).getByRole('listitem')
  for (const name of ['Tuck', 'Straddle', 'Full']) {
    await page.getByRole('textbox', { name: 'New step' }).fill(name)
    await page.getByRole('button', { name: 'Add step' }).click()
    await expect(page.getByRole('listitem', { name })).toBeVisible()
  }
  await expectLadder()

  // With the buttons of the handle, from the keyboard.
  await page.getByRole('button', { name: 'Move Full', exact: true }).press('Enter')
  const up = page.getByRole('button', { name: 'Move up' })
  await up.press('Enter')
  await expect(steps).toHaveText(['Tuck', 'Full', 'Straddle'])
  await expect(up).toBeFocused()
  await up.press('Enter')
  await expect(steps).toHaveText(['Full', 'Tuck', 'Straddle'])
  await expect(up).toHaveAttribute('aria-disabled', 'true')
  await expect(up).toBeFocused()
  await expectLadder()
  // Escape closes the buttons only, and not the sheet around them.
  await page.keyboard.press('Escape')
  await expect(up).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Move Full', exact: true })).toBeFocused()
  await expect(steps).toHaveCount(3)

  // By dragging the row: Full back to the end.
  await dragWithMouse(
    page,
    page.getByRole('listitem', { name: 'Full' }),
    page.getByRole('listitem', { name: 'Straddle' }),
  )
  await expect(steps).toHaveText(['Tuck', 'Straddle', 'Full'])

  await closeLadder(page)
  await page.getByRole('combobox', { name: 'Progression step from' }).selectOption('Straddle')
  await expectEditing(page, 'Front lever', { expectScreen, expectSheet })
  await finishPrescription(page)
  await page.getByRole('button', { name: 'Save routine' }).click()

  await page.getByRole('button', { name: 'Start Levers' }).click()
  await expectScreen('Front lever')
  await page.getByRole('button', { name: 'Progression step, Straddle' }).click()
  await expectSheet('Progression step')
  await page.getByRole('button', { name: 'Full' }).click()
  await expect(page.getByRole('button', { name: 'Progression step, Full' })).toBeVisible()
  await page.getByRole('button', { name: 'Log set' }).click()
  await expect(page.getByRole('button', { name: 'Set 1, 10 seconds' })).toBeVisible()
})
