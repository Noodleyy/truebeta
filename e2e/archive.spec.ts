import { expect, test } from './fixtures.ts'
import { sessionRow } from './layout.ts'

test('used things are archived and brought back, unused ones are deleted', async ({
  page,
  expectScreen,
  expectSheet,
}) => {
  // Many axe scans, each in light and dark.
  test.slow()

  await page.goto('/routines/new')
  await page.getByRole('textbox', { name: 'Name' }).fill('Pull day')
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await page.getByRole('textbox', { name: 'New exercise' }).fill('Typo')
  await page.getByRole('button', { name: 'Create exercise' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()

  // Held by the draft, so it can only be archived. Without the draft it is unused.
  await page.getByRole('link', { name: 'Home' }).click()
  await page.getByRole('link', { name: 'New routine' }).click()
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await page.getByRole('button', { name: 'Delete Typo' }).press('Enter')
  await expect(page.getByRole('button', { name: 'Undo' })).toBeFocused()
  await expectSheet('Add exercise')
  await page.getByRole('textbox', { name: 'New exercise' }).fill('Pull-up')
  await page.getByRole('button', { name: 'Create exercise' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  await page.getByRole('textbox', { name: 'Name' }).fill('Pull day')
  await page.getByRole('button', { name: 'Save routine' }).click()

  await page.getByRole('button', { name: 'Start Pull day' }).click()
  await page.getByRole('button', { name: 'Log set' }).click()
  await expect(page.getByRole('button', { name: /^Set 1, 5/ })).toBeVisible()

  await page.getByRole('link', { name: 'Home' }).click()
  await sessionRow(page, '^Pull day').click()
  await expectScreen('Edit routine')
  await page.getByRole('button', { name: 'Archive routine' }).click()
  await expect(page.getByRole('status')).toHaveText('Pull day archived')
  await expectScreen('Home')
  // The message outlives a reload.
  await page.reload()
  await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible()

  await page.getByText('Archived', { exact: true }).press('Enter')
  await expectScreen('Home')
  await page.getByRole('button', { name: 'Bring back Pull day' }).click()
  await expect(page.getByRole('button', { name: 'Start Pull day' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Undo' })).toBeHidden()

  await page.getByRole('link', { name: 'Progress' }).click()
  await page.getByRole('link', { name: /Pull-up/ }).click()
  await page.getByRole('button', { name: 'Archive exercise' }).click()
  await expect(page.getByRole('status')).toHaveText('Pull-up archived')
  await page.getByText('Archived', { exact: true }).click()
  await expectScreen('Progress')
  await page.getByRole('button', { name: 'Bring back Pull-up' }).click()
  await expect(page.getByRole('list', { name: 'Exercises', exact: true })).toBeVisible()
})
