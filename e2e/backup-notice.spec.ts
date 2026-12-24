import { expect, goOnWithoutInstalling, test } from './fixtures.ts'

const day = 24 * 60 * 60 * 1000

test('the backup notice saves a backup, and goes', async ({ page, browserName, expectScreen }) => {
  await page.goto('/')
  await goOnWithoutInstalling(page, browserName)
  await page.getByRole('link', { name: 'New routine' }).click()
  await page.getByRole('textbox', { name: 'Name' }).fill('Pull day')
  await page.getByRole('button', { name: 'Save routine' }).click()
  await expect(page.getByRole('button', { name: 'Start Pull day' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Save backup' })).toBeHidden()

  // More than the 30 days after which it is due, whatever the browser says about storage.
  await page.clock.setFixedTime(Date.now() + 31 * day)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Save backup' })).toBeVisible()
  await expectScreen('Home')

  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save backup' }).click()
  expect((await download).suggestedFilename()).toMatch(/^training-tracker-.+\.json$/)
  await expect(page.getByText(/Download started/)).toBeFocused()
  await expect(page.getByRole('button', { name: 'Save backup' })).toBeHidden()
})
