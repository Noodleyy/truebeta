import { expect, test } from './fixtures.ts'
import { besideListLevel, sessionRow } from './layout.ts'

test('a past Session is corrected, moved, deleted and brought back', async ({
  page,
  expectScreen,
}) => {
  // Many axe scans, each in light and dark.
  test.slow()

  await page.goto('/routines/new')
  await page.getByRole('textbox', { name: 'Name' }).fill('Pull day')
  for (const name of ['Pull-up', 'Row']) {
    await page.getByRole('button', { name: 'Add exercise' }).click()
    await page.getByRole('textbox', { name: 'New exercise' }).fill(name)
    await page.getByRole('button', { name: 'Create exercise' }).click()
    await expect(page.getByRole('dialog')).toBeHidden()
  }
  await page.getByRole('button', { name: 'Save routine' }).click()
  await page.getByRole('button', { name: 'Start Pull day' }).click()
  await page.getByRole('button', { name: 'Log set' }).click()
  await expect(page.getByRole('button', { name: /^Set 1, 5/ })).toBeVisible()

  await page.getByRole('link', { name: 'History' }).click()
  await sessionRow(page, 'Pull day').click()
  await expectScreen('Pull day', besideListLevel(page))
  await page.getByRole('link', { name: /^Pull-up/ }).click()
  await expectScreen('Pull-up')
  await page.getByRole('button', { name: /^Set 1, 5/ }).click()
  await page.getByRole('textbox', { name: 'Reps' }).fill('8')
  await page.getByRole('button', { name: 'Log set' }).click()
  await expect(page.getByRole('button', { name: 'Set 1, 8 reps' })).toBeVisible()

  await page.getByRole('button', { name: 'Set 1, 8 reps' }).click()
  await page.getByRole('button', { name: 'Take back set 1' }).press('Enter')
  await expect(page.getByRole('status')).toHaveText('Pull-up set 1 taken back')
  await expect(page.getByRole('button', { name: 'Undo' })).toBeFocused()
  await expectScreen('Pull-up')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Set 1, 8 reps' })).toBeFocused()

  await page.getByRole('link', { name: 'Back' }).click()
  await expectScreen('Pull day', besideListLevel(page))
  await expect(page.getByRole('list', { name: 'Logged', exact: true })).toContainText('8 reps')

  await page.getByLabel('Date and time').fill('2026-03-04T18:30')
  await page.getByRole('link', { name: 'History' }).click()
  await expectScreen('History')
  await expect(sessionRow(page, 'Pull day')).toContainText('Wed, 4 Mar 2026')
  await sessionRow(page, 'Pull day').click()

  await page.getByRole('button', { name: 'Delete session' }).press('Enter')
  await expectScreen('History')
  await expect(page.getByRole('status')).toHaveText('Pull day deleted')
  await expect(page.getByRole('button', { name: 'Undo' })).toBeFocused()
  await expect(sessionRow(page, 'Pull day')).toBeHidden()
  await page.keyboard.press('Enter')
  await expect(sessionRow(page, 'Pull day')).toBeFocused()
})
