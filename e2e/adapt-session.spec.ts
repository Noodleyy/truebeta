import { expect, test } from './fixtures.ts'
import { afterExerciseChange, isDesktop, openExercises } from './layout.ts'

test('an empty Session is filled, adapted and finished early', async ({
  page,
  expectScreen,
  expectSheet,
}) => {
  // Many axe scans, each in light and dark.
  test.slow()

  await page.goto('/')
  await page.getByRole('button', { name: 'Start empty session' }).click()
  await expectSheet('Add exercise')
  await page.keyboard.press('Escape')
  await expectScreen('Session')
  const add = page.getByRole('button', { name: 'Add exercise' })
  await expect(add).toBeFocused()
  await add.click()
  await page.getByRole('textbox', { name: 'New exercise' }).fill('Pull-up')
  await page.getByRole('button', { name: 'Create exercise' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  await expectScreen('Pull-up')

  await page.getByRole('button', { name: 'Exercise note, none' }).click()
  await expectSheet('Exercise note')
  await page.getByRole('textbox', { name: 'Note' }).fill('Slow on the way down')
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(page.getByRole('button', { name: 'Exercise note, Slow' })).toBeVisible()

  const back = afterExerciseChange(page)
  for (const name of ['Row', 'Curl']) {
    await openExercises(page)
    await page.getByRole('button', { name: 'Add exercise' }).click()
    await page.getByRole('textbox', { name: 'New exercise' }).fill(name)
    await page.getByRole('button', { name: 'Create exercise' }).click()
    await expect(page.getByRole('dialog')).toBeHidden()
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
  }

  await openExercises(page, 'keyboard')
  // Beside the logging screen they are part of it.
  await (isDesktop(page) ? expectScreen('Curl') : expectSheet('Exercises'))
  await page.getByRole('button', { name: 'Remove Row' }).press('Enter')
  await expect(page.getByRole('dialog')).toBeHidden()
  // Row held nothing, so there is nothing to undo.
  await expect(back).toBeFocused()

  await openExercises(page, 'keyboard')
  await page.getByRole('button', { name: 'Swap Curl' }).press('Enter')
  await expectSheet('Swap Curl')
  await page.getByRole('button', { name: 'Row', exact: true }).press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: 'Row' })).toBeVisible()
  await expect(back).toBeFocused()

  await openExercises(page)
  await page.getByRole('button', { name: /^Pull-up/ }).click()
  await page.getByRole('button', { name: 'Log set' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Row' })).toBeVisible()
  await page.reload()

  await openExercises(page)
  await page.getByRole('button', { name: 'Remove Pull-up' }).click()
  await expect(page.getByRole('status')).toHaveText('Pull-up removed')
  await expectScreen('Row')
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Pull-up' })).toBeVisible()

  await openExercises(page)
  await page.getByRole('link', { name: 'Finish' }).click()

  await expectScreen('Session')
  await expect(
    page.getByRole('list', { name: 'Logged', exact: true }).getByRole('listitem'),
  ).toHaveText(['Pull-up5 repsSlow on the way down'])
})
