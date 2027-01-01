import { expect, test } from './fixtures.ts'
import { openBackup } from './hintFile.ts'
import { isDesktop } from './layout.ts'

// The Progress hint while logging, from a prepared Export file with a hint ready: accepted and taken
// back, and a scan of each state on a phone and on desktop.

test('a hint is accepted and taken back, also while resting', async ({ page, expectScreen }) => {
  // Many axe scans, each in light and dark.
  test.slow()
  // A short phone has the least room.
  if (!isDesktop(page)) await page.setViewportSize({ width: 412, height: 640 })
  const log = page.getByRole('button', { name: 'Log set' })
  // A desktop window scrolls: only on a phone has the button to stay in view.
  const expectInView = async () => {
    if (!isDesktop(page)) await expect(log).toBeInViewport({ ratio: 1 })
  }
  await openBackup(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'Start Pull day' }).click()
  const reps = page.getByRole('textbox', { name: 'Reps' })
  await expectScreen('Push-up')
  await log.click()

  // The Row, with the rest of the Push-up still running.
  const go = page.getByRole('button', { name: 'Go to Advanced tuck' })
  const why = page.getByText('Last 2 times: 12 · 11 and 12 · 11 reps')
  await expect(go).toBeVisible()
  await expect(why).toBeHidden()
  await expectInView()
  await expectScreen('Front lever row')

  await go.click()
  const back = page.getByRole('button', { name: 'Back to Tuck' })
  await expect(back).toBeVisible()
  await expect(log).toBeFocused()
  await expect(reps).toHaveValue('8')
  await expectInView()
  await expectScreen('Front lever row')
  await back.click()
  await expect(reps).toHaveValue('12')

  await page.getByRole('button', { name: 'Skip rest' }).click()
  await expect(why).toBeVisible()
  await expectInView()
  await expectScreen('Front lever row')

  await go.click()
  const done = page.getByText('Up to Advanced tuck, from 8 reps')
  await expect(done).toBeAttached()
  await expect(log).toBeFocused()
  await expectInView()
  await expectScreen('Front lever row')

  await log.click()
  await expect(back).toBeHidden()
  await log.click()

  // Nothing to tap: it only says so.
  await expect(page.getByText('Time to make it harder')).toBeVisible()
  await expectInView()
  await expectScreen('Assisted dip')
  await log.click()
  await log.click()

  // More weight, while resting and not.
  const more = page.getByRole('button', { name: 'Go to 12.5 kg' })
  await expect(more).toBeVisible()
  await expectInView()
  await expectScreen('Pull-up')
  await page.getByRole('button', { name: 'Skip rest' }).click()
  await expect(page.getByText('Last 2 times: 12 and 12 reps')).toBeVisible()
  await expectScreen('Pull-up')
  await log.click()

  // Easier.
  await page.getByRole('button', { name: 'Skip rest' }).click()
  await expect(page.getByText('Below 8 the last 2 times: 7 and 7 reps')).toBeVisible()
  await expectInView()
  await expectScreen('Squat')
  await page.getByRole('button', { name: 'Go to 7.5 kg' }).click()
  await expect(page.getByText('Down to 7.5 kg, from 8 reps')).toBeAttached()
  await expectScreen('Squat')
})
