import { expect, test } from './fixtures.ts'
import { logStretch } from './stretchBackup.ts'

// The explanation of a stretch while logging, with a scan of each state on a phone and on desktop.
// The figure in it is in stretch-figure.spec.ts.

test('a stretch is explained while it is logged', async ({ page, expectScreen, expectSheet }) => {
  await logStretch(page, 'pancake-good-morning')
  const info = page.getByRole('button', { name: 'How to do Pancake good morning' })
  await expect(info).toBeVisible()
  await expectScreen('Pancake morning')

  await info.click()
  await expectSheet('Pancake good morning')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(info).toBeFocused()
})
