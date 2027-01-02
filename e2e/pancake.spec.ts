import { expect, expectNoAxeViolations, goOnWithoutInstalling, test } from './fixtures.ts'
import { mainNav } from './layout.ts'

test('the athlete measures without a photo, corrects, and deletes with Undo', async ({
  page,
  expectScreen,
}) => {
  // Many axe scans, each in light and dark.
  test.slow()
  await page.goto('/')
  await goOnWithoutInstalling(page)

  await page.getByRole('link', { name: /^Pancake/ }).click()
  await expect(page.getByRole('heading', { name: 'How deep do you get?' })).toBeVisible()
  await expectScreen('Pancake')

  const angle = page.getByRole('textbox', { name: 'Angle in degrees' })
  const measure = async (typed: string) => {
    await page.getByRole('link', { name: 'Measure' }).click()
    await angle.fill(typed)
    await page.getByRole('button', { name: 'Save' }).click()
    await expect(page.getByText('Saved')).toBeVisible()
  }

  await page.getByRole('link', { name: 'Measure' }).click()
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('alert')).toHaveText('Add an angle, or tick what touches the floor.')
  await expectScreen('Measure')
  await angle.pressSequentially('104')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('img', { name: 'Drawing of an angle of 104°' })).toBeVisible()
  await expectNoAxeViolations(page)
  await page.getByRole('link', { name: 'Done' }).click()
  await expectScreen('Pancake')

  await measure('79')
  await expect(page.getByText('25° deeper than last time.')).toBeVisible()
  await page.getByRole('link', { name: 'Done' }).click()
  await measure('-12')
  await page.getByRole('link', { name: 'Done' }).click()

  // Only a Touch point: no picture.
  await page.getByRole('link', { name: 'Measure' }).click()
  await page.getByRole('checkbox', { name: 'Chest' }).check()
  await page.getByRole('textbox', { name: /Note/ }).fill('After climbing')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Deeper than last time.')).toBeVisible()
  await expect(page.getByRole('img')).toHaveCount(0)
  await expectNoAxeViolations(page)

  await page.getByRole('link', { name: 'Edit measurement' }).click()
  await expectScreen('Edit measurement')
  await angle.fill('-20')
  await expect(angle).toHaveValue('−20')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('−20°')).toBeVisible()
  await page.getByRole('link', { name: 'Done' }).click()

  await expectScreen('Pancake')
  await page.getByRole('link', { name: 'All 4 measurements' }).click()
  await expectScreen('Measurements')

  await mainNav(page).getByRole('link', { name: 'Progress' }).click()
  await expect(page.getByRole('link', { name: /^Pancake −20° on/ })).toBeVisible()
  await expectScreen('Progress')
  await mainNav(page).getByRole('link', { name: 'Home' }).click()
  await expect(page.getByRole('link', { name: /^Pancake −20° on/ })).toBeVisible()
  await expectScreen('Home')

  await page.getByRole('link', { name: /^Pancake/ }).click()
  await page.getByRole('link', { name: /^−20°/ }).click()
  await page.getByRole('button', { name: 'Delete measurement' }).click()
  await expect(page.getByRole('button', { name: 'Undo' })).toBeFocused()
  await expect(page.getByRole('link', { name: /^−20°/ })).toHaveCount(0)
  await expectScreen('Pancake')
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('link', { name: /^−20°/ })).toBeVisible()
})
