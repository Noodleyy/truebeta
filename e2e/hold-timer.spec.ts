import { expect, expectNoAxeViolations, test, goOnWithoutInstalling } from './fixtures.ts'

test('a hold is timed to its target and logged', async ({ page, expectSheet, browserName }) => {
  // Many axe scans, each in light and dark.
  test.slow()
  await page.emulateMedia({ reducedMotion: 'reduce' })

  await page.goto('/routines/new')
  await goOnWithoutInstalling(page, browserName)
  await page.getByRole('textbox', { name: 'Name' }).fill('Core')
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await page.getByRole('textbox', { name: 'New exercise' }).fill('Plank')
  await page.getByRole('radio', { name: 'Seconds' }).check({ force: true })
  await page.getByRole('button', { name: 'Create exercise' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  await page.getByRole('button', { name: 'Save routine' }).click()
  await page.getByRole('button', { name: 'Start Core' }).click()

  // The clock of the app only stands still where it is put: the timers of the page run as ever.
  const start = Date.now()
  const at = (seconds: number) => page.clock.setFixedTime(start + seconds * 1000)
  await at(0)
  await page.getByRole('button', { name: 'Start hold timer' }).click()
  const timer = page.getByRole('dialog', { name: 'Hold timer' })
  await expect(timer).toContainText('Get ready')
  await expectSheet('Hold timer')

  // Escape cancels, and the focus is back where it was.
  await page.keyboard.press('Escape')
  await expect(timer).toBeHidden()
  await expect(page.getByRole('button', { name: 'Start hold timer' })).toBeFocused()

  await page.getByRole('button', { name: 'Start hold timer' }).click()
  await at(9)
  await expect(timer).toContainText('of 10 seconds')
  await expectSheet('Hold timer')

  await at(19)
  await expect(timer).toContainText('Target reached')
  await expectSheet('Hold timer')

  // Anywhere on the screen.
  await page.mouse.click(20, 20)
  await expect(timer).toBeHidden()
  await expect(page.getByRole('textbox', { name: 'Seconds' })).toHaveValue('10')
  await expect(page.getByRole('button', { name: 'Measured 14 s' })).toBeVisible()
  // With the offer on screen.
  await expectNoAxeViolations(page)
  await page.getByRole('button', { name: 'Log set' }).click()
  await expect(page.getByRole('button', { name: 'Set 1, 10 seconds' })).toBeVisible()
})
