import { expect, test } from './fixtures.ts'
import { openExercises } from './layout.ts'

test('climbing holds fall when a Session is finished, and Home marks the day', async ({
  page,
  expectScreen,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/routines/new')
  await page.getByRole('textbox', { name: 'Name' }).fill('Pull day')
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await page.getByRole('textbox', { name: 'New exercise' }).fill('Pull-up')
  await page.getByRole('button', { name: 'Create exercise' }).click()
  await page.getByRole('button', { name: 'Save routine' }).click()

  await page.getByRole('button', { name: 'Start Pull day' }).click()
  await page.getByRole('button', { name: 'Log set' }).click()
  await expect(page.getByRole('button', { name: /^Set 1, 5/ })).toBeVisible()
  await openExercises(page)
  await page.getByRole('link', { name: 'Finish' }).click()

  const holds = page.getByTestId('falling-holds')
  await expect(holds).toBeVisible()
  await expectScreen('Pull day')
  // With reduced motion they are not there at all.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(holds).toBeHidden()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  // They lie over the summary without taking the tap.
  await page.getByRole('link', { name: 'Done' }).click()

  await expectScreen('Home')
  await expect(page.getByRole('list', { name: 'This week' })).toContainText('trained, Pull day')
  await expect(page.getByRole('link', { name: /^Pull day .+, last done$/ })).toBeVisible()
})
