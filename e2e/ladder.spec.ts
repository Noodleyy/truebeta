import { expect, test } from './fixtures.ts'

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
  await page.getByRole('button', { name: 'Create exercise' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  await page.getByRole('button', { name: /^Front lever/ }).click()
  await page.getByRole('button', { name: 'Progression steps' }).click()
  await expectSheet('Progression steps')

  const steps = page.getByRole('grid', { name: 'Steps' }).getByRole('row')
  for (const name of ['Tuck', 'Straddle', 'Full']) {
    await page.getByRole('textbox', { name: 'New step' }).fill(name)
    await page.getByRole('button', { name: 'Add step' }).click()
    await expect(page.getByRole('row', { name })).toBeVisible()
  }
  await expectSheet('Progression steps')

  // With the keyboard: pick up Full and drop it before the first step.
  await page.getByRole('button', { name: 'Drag Full' }).press('Enter')
  // Each key waits for the drop target it needs: the drag starts a moment after the key.
  await expect(page.locator(':focus')).toHaveAccessibleName(/^Insert /)
  await page.keyboard.press('Home')
  await expect(page.getByRole('button', { name: 'Insert before Tuck' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(steps).toHaveText(['Full', 'Tuck', 'Straddle'])

  // By dragging the row: Full back to the end.
  const last = page.getByRole('row', { name: 'Straddle' })
  const box = (await last.boundingBox())!
  await page
    .getByRole('row', { name: 'Full' })
    .dragTo(last, { targetPosition: { x: box.width / 2, y: box.height - 4 } })
  await expect(steps).toHaveText(['Tuck', 'Straddle', 'Full'])

  await page
    .getByRole('dialog', { name: 'Progression steps' })
    .getByRole('button', { name: 'Close' })
    .click()
  await page.getByRole('combobox', { name: 'Progression step from' }).selectOption('Straddle')
  await expectSheet('Front lever')
  await page.getByRole('button', { name: 'Done' }).click()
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
