import { expect, test } from './fixtures.ts'
import { besideListLevel, sessionRow } from './layout.ts'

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
  await page.getByRole('button', { name: 'Create exercise' }).click()

  await page.getByRole('button', { name: 'Icon and colour' }).click()
  // The input itself is hidden: a tap lands on what it shows.
  const pick = (name: string) => page.locator('label', { hasText: name }).click()
  await pick('Climbing')
  // Each colour is scanned with its check mark, in light and dark.
  for (const colour of ['Orange', 'Magenta', 'Violet', 'Salmon', 'Blue', 'Pink']) {
    await pick(colour)
    await expect(page.getByRole('radio', { name: colour })).toBeChecked()
    await expectSheet('Icon and colour')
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

test('Prescriptions are reordered by dragging and with the keyboard', async ({
  page,
  expectScreen,
}) => {
  await page.goto('/routines/new')
  await expectScreen('New routine')
  await page.getByRole('textbox', { name: 'Name' }).fill('Pull day')
  for (const name of ['Row', 'Curl', 'Hang']) {
    await page.getByRole('button', { name: 'Add exercise' }).click()
    await page.getByRole('textbox', { name: 'New exercise' }).fill(name)
    await page.getByRole('button', { name: 'Create exercise' }).click()
  }
  const rows = page.getByRole('grid', { name: 'Exercises' }).getByRole('row')
  await expect(rows).toContainText(['Row', 'Curl', 'Hang'])

  await page.getByRole('button', { name: 'Drag Hang' }).press('Enter')
  // Each key waits for the drop target it needs: the drag starts a moment after the key.
  await expect(page.locator(':focus')).toHaveAccessibleName(/^Insert /)
  await page.keyboard.press('Home')
  await expect(page.getByRole('button', { name: 'Insert before Row' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(rows).toContainText(['Hang', 'Row', 'Curl'])

  // By dragging from its handle: Hang back to the end. The pointer takes hold of the row there; the
  // button itself is for the keyboard and the screen reader.
  const last = page.getByRole('row', { name: 'Curl' })
  const box = (await last.boundingBox())!
  const hang = page.getByRole('row', { name: 'Hang' })
  const row = (await hang.boundingBox())!
  const handle = (await page.getByRole('button', { name: 'Drag Hang' }).boundingBox())!
  await hang.dragTo(last, {
    sourcePosition: { x: handle.x - row.x + handle.width / 2, y: row.height / 2 },
    targetPosition: { x: box.width / 2, y: box.height - 4 },
  })
  await expect(rows).toContainText(['Row', 'Curl', 'Hang'])

  // A row still opens its Prescription, also with the keyboard.
  await page.getByRole('button', { name: /^Curl/ }).press('Enter')
  await expect(page.getByRole('dialog', { name: 'Curl' })).toBeVisible()
})
