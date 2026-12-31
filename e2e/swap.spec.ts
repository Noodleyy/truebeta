import { expect, test } from './fixtures.ts'
import { createExercise, editingPart, expectEditing, finishPrescription } from './layout.ts'

// Swapping an Exercise of a Routine, scanned as a sheet on a phone and in the panel on desktop.

test('an Exercise is swapped by keyboard and keeps its Sets', async ({
  page,
  expectScreen,
  expectSheet,
}) => {
  await page.goto('/routines/new')
  await expectScreen('New routine')
  await page.getByRole('textbox', { name: 'Name' }).fill('Core')
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await page.getByRole('textbox', { name: 'New exercise' }).fill('Curl')
  await createExercise(page)
  await page.getByRole('button', { name: /^Curl/ }).click()
  await page.getByRole('button', { name: 'Increase sets to' }).click()
  await finishPrescription(page)
  await page.getByRole('button', { name: /^Curl/ }).click()

  await page.getByRole('button', { name: 'Swap Curl' }).press('Enter')
  await expectEditing(page, 'Swap Curl', { expectScreen, expectSheet })
  await editingPart(page, 'Swap Curl').getByRole('textbox', { name: 'New exercise' }).fill('Plank')
  await page.getByRole('radio', { name: 'Seconds' }).check()
  await createExercise(page)

  await expectEditing(page, 'Plank', { expectScreen, expectSheet })
  await finishPrescription(page)
  const row = page.getByRole('button', { name: /^Plank/ })
  await expect(row).toContainText('3–4 × 10 s')
  // On a phone the sheet gives the focus back to the row, on desktop Escape does.
  if (await editingPart(page, 'Plank').isVisible()) await page.keyboard.press('Escape')
  await expect(row).toBeFocused()
})
