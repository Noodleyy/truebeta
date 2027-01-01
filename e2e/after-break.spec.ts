import { expect, test } from './fixtures.ts'
import { homeWith, plan, session } from './planFile.ts'

// The question after a break, from a prepared Export file. The mobile projects have the phone layout,
// Firefox desktop the desktop one (docs/testing.md).

test('Home asks how to go on after a break, and the answer holds', async ({
  page,
  expectScreen,
}) => {
  // Trained on 4 January, opened on the 22nd.
  await homeWith(
    page,
    [plan('hyper', 'Front lever hypertrophy', 3), plan('skill', 'Front lever skill', 6)],
    [session('hyper', 0, 3), session('skill', 0, 6)],
    22,
  )

  const hypertrophy = page.getByRole('region', { name: 'Welcome back Front lever hypertrophy' })
  await expect(hypertrophy.getByText(/It has been 18 days/)).toBeVisible()
  const skill = page.getByRole('region', { name: 'Welcome back Front lever skill' })
  await expect(skill.getByRole('button', { name: 'Finish cycle' })).toBeVisible()
  await expectScreen('Home')

  await hypertrophy.getByRole('button', { name: 'Go back to week 2' }).click()

  await expect(hypertrophy).toBeHidden()
  await expect(page.getByText('Week 2 of 6')).toBeVisible()
  await expect(page.getByRole('link', { name: /^Front lever hypertrophy Week/ })).toBeFocused()
  await expectScreen('Home')

  await page.reload()
  await expect(page.getByText('Week 2 of 6')).toBeVisible()
  await expect(skill).toBeVisible()
  await expect(hypertrophy).toBeHidden()
})
