import { expect, test } from './fixtures.ts'
import { openBackup } from './hintFile.ts'

// What is set about the Progress hint and "Next time" on the summary, from a prepared Export file,
// with a scan of each state on a phone and on desktop (#153).

test('the choice, the weight and the switch are set', async ({ page, expectScreen }) => {
  // Several axe scans, each in light and dark.
  test.slow()
  await openBackup(page)
  await page.goto('/')
  await page.getByRole('link', { name: 'Pull day' }).click()
  await page.getByRole('button', { name: /^Pull-up/ }).click()

  const row = page.locator('summary', { hasText: 'Progress hint' })
  await expect(row).toContainText('Near the top')
  await expectScreen('Edit routine')
  await row.click()
  await page.getByRole('radio', { name: /^Every set at the top/ }).check()
  await expect(row).toContainText('Every set at the top')
  await expectScreen('Edit routine')

  const weight = page.getByRole('textbox', { name: 'Weight to go up or down by' })
  await weight.fill('0')
  await expect(page.getByText('Give a weight above 0.')).toBeVisible()
  await expectScreen('Edit routine')

  await page.goto('/settings')
  const hints = page.getByRole('switch', { name: 'Progress hints' })
  await expect(hints).toBeChecked()
  await expectScreen('Settings')
  await hints.click()
  await expect(hints).not.toBeChecked()
  await expectScreen('Settings')

  await page.goto('/')
  await page.getByRole('link', { name: 'Pull day' }).click()
  await page.getByRole('button', { name: /^Pull-up/ }).click()
  await expect(row).toContainText('Off in Settings')
  await row.click()
  await expectScreen('Edit routine')
})

test('the summary says what comes next time, right after finishing', async ({
  page,
  expectScreen,
}) => {
  test.slow()
  await openBackup(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'Start Pull day' }).click()
  const log = page.getByRole('button', { name: 'Log set' })
  const next = page.getByRole('list', { name: 'Next time' })
  // 7 Sets over 5 Exercises, each as suggested.
  const filled = page.getByRole('button', { name: /^Set \d, \d+ reps$/ })
  for (const sets of [1, 2, 2, 1, 1]) {
    for (let set = 1; set <= sets; set++) {
      await log.click()
      if (set < sets) await expect(filled).toHaveCount(set)
    }
  }

  await expect(next.getByRole('listitem')).toHaveText([
    /Front lever row.*Tuck → Advanced tuck/,
    /Assisted dip.*Time to make it harder/,
    /Pull-up.*10 kg → 12\.5 kg/,
    /Squat.*10 kg → 7\.5 kg/,
  ])
  await expect(page.getByText('You choose it when you do this again.')).toBeVisible()
  await expectScreen('Pull day')

  // Loading it again is not finishing again.
  await page.reload()
  await expect(page.getByRole('list', { name: 'Logged', exact: true })).toBeVisible()
  await expect(next).toBeHidden()
})
