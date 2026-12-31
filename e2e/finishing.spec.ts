import type { Locator } from '@playwright/test'
import { expect, goOnWithoutInstalling, test } from './fixtures.ts'
import { createExercise, isDesktop, mainNav, openExercises, sessionRow } from './layout.ts'

test('climbing holds fall when a Session is finished, and Home marks the day', async ({
  page,
  expectScreen,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/routines/new')
  await page.getByRole('textbox', { name: 'Name' }).fill('Pull day')
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await page.getByRole('textbox', { name: 'New exercise' }).fill('Pull-up')
  await createExercise(page)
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

test('on a phone the buttons of a long summary stay in view, and cover no field', async ({
  page,
}) => {
  test.skip(isDesktop(page), 'From 1024 px the buttons follow the summary')
  await page.goto('/routines/new')
  await goOnWithoutInstalling(page)
  await page.getByRole('textbox', { name: 'Name' }).fill('Pull day')
  const names = ['Pull-up', 'Row', 'Curl', 'Dip', 'Push-up', 'Squat']
  for (const name of names) {
    await page.getByRole('button', { name: 'Add exercise' }).click()
    await page.getByRole('textbox', { name: 'New exercise' }).fill(name)
    await createExercise(page)
  }
  await page.getByRole('button', { name: 'Save routine' }).click()
  await page.getByRole('button', { name: 'Start Pull day' }).click()
  // All 3 Sets of each: the last one of all leads to the summary.
  for (const name of names) {
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
    for (const next of ['Set 2, empty', 'Set 3, empty']) {
      await page.getByRole('button', { name: 'Log set' }).click()
      await expect(page.getByRole('button', { name: next })).toHaveAttribute('aria-current', 'true')
    }
    await page.getByRole('button', { name: 'Log set' }).click()
  }
  await expect(page.getByRole('list', { name: 'Logged', exact: true })).toContainText('Squat')

  const done = page.getByRole('link', { name: 'Done' })
  const edit = page.getByRole('link', { name: 'Edit session' })
  const note = page.getByRole('textbox', { name: 'Note' })
  const box = async (locator: Locator) => (await locator.boundingBox())!
  const tabsTop = async () => (await box(mainNav(page))).y
  // A short phone, so that the summary is longer than the screen, and yet both are in view above
  // the tabs.
  await page.setViewportSize({ width: page.viewportSize()!.width, height: 640 })
  await expect(note).not.toBeInViewport({ ratio: 1 })
  for (const button of [done, edit]) {
    await expect(button).toBeInViewport({ ratio: 1 })
    const { y, height } = await box(button)
    expect(y + height).toBeLessThanOrEqual(await tabsTop())
  }

  const expectNoteUncovered = async () => {
    await note.focus()
    await expect(note).toBeInViewport({ ratio: 1 })
    const { y, height } = await box(note)
    expect(y + height).toBeLessThanOrEqual((await box(done)).y)
  }
  await expectNoteUncovered()

  // Opened from History it is the same.
  await done.click()
  await mainNav(page).getByRole('link', { name: 'History' }).click()
  await sessionRow(page, 'Pull day').click()
  await expect(done).toBeInViewport({ ratio: 1 })
  await expectNoteUncovered()
})
