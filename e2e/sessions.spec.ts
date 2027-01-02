import { expect, test, goOnWithoutInstalling } from './fixtures.ts'
import {
  besideListLevel,
  continueSession,
  createExercise,
  expectEditing,
  finishPrescription,
  sessionRow,
} from './layout.ts'

test(
  'a Routine is started, logged and found in History',
  { tag: '@smoke' },
  async ({ page, expectScreen, expectSheet }) => {
    // Many axe scans, each in light and dark.
    test.slow()

    await page.goto('/routines/new')
    await goOnWithoutInstalling(page)
    await page.getByRole('textbox', { name: 'Name' }).fill('Pull day')
    await page.getByRole('button', { name: 'Add exercise' }).click()
    await page.getByRole('textbox', { name: 'New exercise' }).fill('Pull-up')
    await createExercise(page)
    await page.getByRole('button', { name: /^Pull-up/ }).click()
    await expectEditing(page, 'Pull-up', { expectScreen, expectSheet })
    await page.getByRole('textbox', { name: 'Added weight from' }).fill('2,5')
    await page.getByRole('button', { name: 'Increase rest from' }).click()
    await page.getByRole('textbox', { name: 'Tempo' }).fill('3010')
    await finishPrescription(page)
    await page.getByRole('button', { name: 'Save routine' }).click()

    await page.getByRole('button', { name: 'Start Pull day' }).click()
    await expectScreen('Pull-up')
    // Two lines on a short phone, one otherwise.
    await expect(page.getByText(/Rest 15 s/)).toBeVisible()
    await expect(page.getByText(/3 s down, 1 s up/)).toBeVisible()
    await page.getByRole('button', { name: 'Added weight, 2.5 kg' }).click()
    await expectSheet('Added weight')
    await page.getByRole('button', { name: 'Increase added weight' }).click()
    await page.getByRole('button', { name: 'Done' }).click()
    await expect(page.getByRole('button', { name: 'Added weight, 3 kg' })).toBeVisible()

    await page.getByRole('button', { name: 'RPE, none' }).click()
    await expectSheet('RPE')
    await page.getByRole('button', { name: '7', exact: true }).click()
    await page.getByRole('button', { name: 'RPE, 7' }).click()
    // With the chosen number and the button to clear it.
    await expectSheet('RPE')
    await page.getByRole('button', { name: 'Close' }).click()

    await page.getByRole('textbox', { name: 'Reps' }).fill('7')
    await page.getByRole('button', { name: 'Log set' }).click()
    await expect(page.getByRole('button', { name: 'Set 1, 7 reps' })).toBeVisible()
    await expect(page.getByRole('timer', { name: 'Rest timer' })).toContainText('rest 0:15')
    await page.reload()
    // Scanned with the Rest timer on screen.
    await expectScreen('Pull-up')
    await expect(page.getByRole('timer', { name: 'Rest timer' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Set 1, 7 reps' })).toBeVisible()

    await page.getByRole('link', { name: 'Home' }).click()
    await expectScreen('Home')
    await continueSession(page, 'Pull day')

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
    await sessionRow(page, 'Pull day').click()
    await expectScreen('Pull day', besideListLevel(page))
    await expect(page.getByRole('list', { name: 'Logged', exact: true })).toContainText(
      '7 · 5 · 5 reps · +3 kg · RPE 7',
    )
    await expect(page.getByRole('textbox', { name: 'Note' })).toHaveValue('Felt strong')
  },
)
