import { expect, test } from './fixtures.ts'

test(
  'a Routine is started, logged and found in History',
  { tag: '@smoke' },
  async ({ page, expectScreen }) => {
    // Many axe scans, each in light and dark.
    test.slow()

    await page.goto('/routines/new')
    await page.getByRole('textbox', { name: 'Name' }).fill('Pull day')
    await page.getByRole('button', { name: 'Add exercise' }).click()
    await page.getByRole('textbox', { name: 'New exercise' }).fill('Pull-up')
    await page.getByRole('button', { name: 'Create exercise' }).click()
    await page.getByRole('button', { name: 'Save routine' }).click()

    await page.getByRole('button', { name: 'Start Pull day' }).click()
    await expectScreen('Pull-up')

    await page.getByRole('textbox', { name: 'Reps' }).fill('7')
    await page.getByRole('button', { name: 'Log set' }).click()
    await expect(page.getByRole('button', { name: 'Set 1, 7 reps' })).toBeVisible()
    await page.reload()
    await expectScreen('Pull-up')
    await expect(page.getByRole('button', { name: 'Set 1, 7 reps' })).toBeVisible()

    await page.getByRole('link', { name: 'Home' }).click()
    await expectScreen('Home')
    await page.getByRole('link', { name: 'Continue' }).click()

    for (const set of [2, 3]) {
      await page.getByRole('button', { name: 'Log set' }).click()
      if (set === 2) await expect(page.getByRole('button', { name: /^Set 2, 5/ })).toBeVisible()
    }

    await expectScreen('Pull day')
    await page.getByRole('textbox', { name: 'Note' }).fill('Felt strong')
    await page.getByRole('link', { name: 'Done' }).click()
    await expectScreen('Home')

    await page.getByRole('link', { name: 'History' }).click()
    await expectScreen('History')
    await page.getByRole('link', { name: /Pull day/ }).click()
    await expectScreen('Pull day')
    await expect(page.getByRole('list', { name: 'Logged' })).toContainText('7 · 5 · 5 reps')
    await expect(page.getByRole('textbox', { name: 'Note' })).toHaveValue('Felt strong')
  },
)
