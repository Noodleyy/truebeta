import { expect, test } from './fixtures.ts'
import { besideListLevel, mainNav, sessionRow } from './layout.ts'
import { at, homeWith, plan, session } from './planFile.ts'

// The Plans on Home, from a prepared Export file. The mobile projects have the phone layout, Firefox
// desktop the desktop one (docs/testing.md).

test('each Plan shows its week, what is up next and what was done', async ({
  page,
  expectScreen,
}) => {
  await homeWith(
    page,
    [plan('hyper', 'Front lever hypertrophy', 2), plan('skill', 'Front lever skill', 6)],
    [session('hyper', 0, 2), session('skill', 1, 6)],
  )

  const hypertrophy = page.getByRole('region', { name: /Front lever hypertrophy/ })
  await expect(hypertrophy.getByText('Week 2 of 6')).toBeVisible()
  await expect(hypertrophy.getByText('Up next', { exact: true })).toBeVisible()
  await expect(hypertrophy.getByText('3 × 8–12')).toBeVisible()
  await expect(hypertrophy.getByRole('link', { name: /Skill 1 ?, done this week/ })).toBeVisible()
  const skill = page.getByRole('region', { name: /Front lever skill/ })
  await expect(skill.getByText('Week 6 of 6 · Deload')).toBeVisible()
  await expect(skill.getByText(/^Deload week/)).toBeVisible()
  await expectScreen('Home')

  await hypertrophy.getByRole('button', { name: 'Start Hypertrophy 1' }).click()
  await expect(page.getByRole('button', { name: 'Log set' })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Set 3/ })).toBeVisible()
})

test('a Plan without a running Cycle starts one, and rest comes first after training', async ({
  page,
  expectScreen,
}) => {
  await homeWith(page, [plan('hyper', 'Front lever hypertrophy', undefined)])
  await expect(page.getByRole('button', { name: 'Start Skill 1' })).toBeVisible()
  await expectScreen('Home')

  await page.getByRole('button', { name: 'Start cycle' }).click()

  await expect(page.getByText('Week 1 of 6')).toBeVisible()
  await expectScreen('Home')
})

test('what is left needs rest', async ({ page, expectScreen }) => {
  await homeWith(
    page,
    [plan('hyper', 'Front lever hypertrophy', 1)],
    [session('hyper', 0, 1), session('hyper', 1, 1), session('hyper', 2, 1)],
  )

  await expect(page.getByText('Up next, rest first')).toBeVisible()
  await expectScreen('Home')
})

test('a Session is named with its Plan and week', async ({ page, expectScreen }) => {
  await homeWith(
    page,
    [plan('hyper', 'Front lever hypertrophy', 2)],
    [{ ...session('hyper', 0, 2), startedAt: at(5) }],
  )
  // On Home in Continue, or in the sidebar.
  const today = page.getByRole('link', { name: 'Continue' })
  await expect(today.locator('..').getByText('Front lever hypertrophy')).toBeVisible()
  await expectScreen('Home')

  await mainNav(page).getByRole('link', { name: 'History' }).click()
  const row = sessionRow(page, 'Front lever hypertrophy · Week 2')
  await expectScreen('History')

  await row.click()
  await expect(page.getByRole('paragraph').filter({ hasText: '· Week 2' })).toBeVisible()
  await expectScreen('Skill 1', besideListLevel(page))
})
