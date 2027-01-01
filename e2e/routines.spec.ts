import { expect, test } from './fixtures.ts'
import { createExercise, expectEditing, finishPrescription, isDesktop } from './layout.ts'

test('a new Routine is still on Home after a reload', async ({
  page,
  expectScreen,
  expectSheet,
}) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'New routine' }).click()
  await expectScreen('New routine')
  await page.getByRole('textbox', { name: 'Name' }).fill('Front lever')

  await page.getByRole('button', { name: 'Add exercise' }).click()
  await page.getByRole('textbox', { name: 'New exercise' }).fill('Front lever hold')
  await page.getByRole('radio', { name: 'Seconds' }).check()
  await expectEditing(page, 'Add exercise', { expectScreen, expectSheet })
  await createExercise(page)

  const row = page.getByRole('button', { name: /^Front lever hold/ })
  await row.click()
  await page.getByRole('button', { name: 'Increase sets to' }).click()
  await expectEditing(page, 'Front lever hold', { expectScreen, expectSheet })
  await finishPrescription(page)
  await expect(row).toContainText('3–4 × 10 s')

  await page.getByRole('button', { name: 'Save routine' }).click()
  await expectScreen('Home')
  await page.reload()

  await page.getByRole('link', { name: 'Front lever', exact: true }).click()
  await expectScreen('Edit routine')
  await expect(row).toContainText('3–4 × 10 s')
})

test('Escape closes a sheet and returns focus to what opened it', async ({
  page,
  expectScreen,
}) => {
  test.skip(isDesktop(page), 'the editor has a panel there (desktop-routine-editor.spec.ts)')
  await page.goto('/routines/new')
  await expectScreen('New routine')
  const opener = page.getByRole('button', { name: 'Add exercise' })

  // Twice: a sheet that closed must open again.
  for (let round = 0; round < 2; round++) {
    await opener.press('Enter')
    await expect(page.getByRole('dialog', { name: 'Add exercise' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toBeHidden()
    await expect(opener).toBeFocused()
  }
})

test('removing a Prescription moves focus to the add button', async ({ page, expectScreen }) => {
  await page.goto('/routines/new')
  await expectScreen('New routine')
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await page.getByRole('textbox', { name: 'New exercise' }).fill('Plank')
  await createExercise(page)

  await page.getByRole('button', { name: /^Plank/ }).press('Enter')
  await page.getByRole('button', { name: 'Remove from routine' }).press('Enter')

  await expect(page.getByRole('button', { name: 'Add exercise' })).toBeFocused()
})
