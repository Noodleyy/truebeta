import { expect, test } from './fixtures.ts'
import {
  besideListLevel,
  createExercise,
  dragWithMouse,
  editingPart,
  expectEditing,
  sessionRow,
} from './layout.ts'

test('a Routine gets an icon and a colour, which follow it through the app', async ({
  page,
  expectScreen,
  expectSheet,
}) => {
  // Every colour is scanned, in light and dark.
  test.slow()
  await page.goto('/routines/new')
  await expectScreen('New routine')
  await page.getByRole('textbox', { name: 'Name' }).fill('Pull day')
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await page.getByRole('textbox', { name: 'New exercise' }).fill('Pull-up')
  await createExercise(page)

  await page.getByRole('button', { name: 'Icon and colour' }).click()
  // The input itself is hidden: a tap lands on what it shows.
  const pick = (name: string) => page.locator('label', { hasText: name }).click()
  await pick('Climbing')
  // Each colour is scanned with its check mark, in light and dark.
  for (const colour of ['Orange', 'Magenta', 'Violet', 'Salmon', 'Blue', 'Pink']) {
    await pick(colour)
    await expect(page.getByRole('radio', { name: colour })).toBeChecked()
    await expectEditing(page, 'Icon and colour', { expectScreen, expectSheet })
  }
  await page.getByRole('button', { name: 'Close' }).click()
  await expectScreen('New routine')
  await page.getByRole('button', { name: 'Save routine' }).click()
  await expectScreen('Home')

  await page.getByRole('button', { name: 'Start Pull day' }).click()
  await expectScreen('Pull-up')
  await page.getByRole('button', { name: 'Log set' }).click()
  await expect(page.getByRole('button', { name: /^Set 1, 5/ })).toBeVisible()
  await expectScreen('Pull-up')
  await page.getByRole('link', { name: 'Back' }).click()
  await expectScreen('Home')
  await page.getByRole('link', { name: 'History' }).click()
  await expectScreen('History')
  await sessionRow(page, 'Pull day').click()
  await expectScreen('Pull day', besideListLevel(page))
})

test('Prescriptions are reordered by dragging and with the buttons', async ({
  page,
  expectScreen,
}) => {
  await page.goto('/routines/new')
  await expectScreen('New routine')
  await page.getByRole('textbox', { name: 'Name' }).fill('Pull day')
  for (const name of ['Row', 'Curl', 'Hang']) {
    await page.getByRole('button', { name: 'Add exercise' }).click()
    await page.getByRole('textbox', { name: 'New exercise' }).fill(name)
    await createExercise(page)
  }
  const rows = page.getByRole('list', { name: 'Exercises' }).getByRole('listitem')
  await expect(rows).toContainText(['Row', 'Curl', 'Hang'])

  await page.getByRole('button', { name: 'Move Hang', exact: true }).click()
  await page.getByRole('button', { name: 'Move up' }).click()
  await page.getByRole('button', { name: 'Move up' }).click()
  await expect(rows).toContainText(['Hang', 'Row', 'Curl'])
  await page.getByRole('button', { name: 'Move Hang', exact: true }).click()

  // By dragging the row: Hang back to the end.
  await dragWithMouse(
    page,
    page.getByRole('listitem', { name: 'Hang' }),
    page.getByRole('listitem', { name: 'Curl' }),
  )
  await expect(rows).toContainText(['Row', 'Curl', 'Hang'])

  // A row still opens its Prescription, also with the keyboard.
  await page.getByRole('button', { name: /^Curl/ }).press('Enter')
  await expect(editingPart(page, 'Curl')).toBeVisible()
})
