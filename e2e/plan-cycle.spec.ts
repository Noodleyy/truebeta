import type { Locator, Page } from '@playwright/test'
import { expect, goOnWithoutInstalling, test } from './fixtures.ts'
import { mainNav } from './layout.ts'
import { at } from './planFile.ts'

// A whole Cycle the way an athlete goes through it, and a backup of one. The Cycle starts on
// Monday 4 January 2027.

const planName = 'Front lever hypertrophy'
const planGroup = (page: Page) => page.getByRole('region', { name: new RegExp(`^${planName}`) })
const planLink = (page: Page) =>
  planGroup(page).getByRole('link', { name: new RegExp(`^${planName}`) })
const homeLink = (page: Page) => mainNav(page).getByRole('link', { name: 'Home' })

/** How a control is activated. */
type Activate = (target: Locator) => Promise<void>

const click: Activate = (target) => target.click()

/** By keyboard alone: Tab, or Shift+Tab to what is further back, until there, then Enter. */
const byKeyboard =
  (page: Page): Activate =>
  async (target) => {
    await expect(target).toBeVisible()
    const where = () =>
      target.evaluate((element) => {
        const focused = document.activeElement
        if (element === focused) return 'here'
        // `body` holds everything, so that from there it goes forward.
        const position = focused?.compareDocumentPosition(element) ?? 0
        return position & Node.DOCUMENT_POSITION_PRECEDING ? 'back' : 'on'
      })
    // Far more than any of these screens has to tab through.
    for (let tabs = 0; tabs < 80; tabs++) {
      const way = await where()
      if (way === 'here') break
      await page.keyboard.press(way === 'back' ? 'Shift+Tab' : 'Tab')
    }
    await expect(target).toBeFocused()
    await page.keyboard.press('Enter')
  }

async function addPlan(page: Page, activate: Activate, scan?: () => Promise<void>) {
  await page.clock.setFixedTime(at(4))
  await page.goto('/')
  await goOnWithoutInstalling(page)
  await activate(page.getByRole('link', { name: new RegExp(`^${planName} 6 weeks`) }))
  const add = page.getByRole('button', { name: 'Add plan' })
  await expect(add).toBeVisible()
  await scan?.()
  await activate(add)
  await expect(page.getByText(`“${planName}” is added to your routines.`)).toBeVisible()
  await expect(planGroup(page).getByText('Week 1 of 6')).toBeVisible()
}

/** Starts the Routine that is up next, logs one Set and goes back to Home. */
async function trainUpNext(
  page: Page,
  activate: Activate,
  routine: string,
  scan?: () => Promise<void>,
) {
  const group = planGroup(page)
  await expect(group.getByText('Up next', { exact: true })).toBeVisible()
  await activate(group.getByRole('button', { name: `Start ${routine}` }))
  const log = page.getByRole('button', { name: 'Log set' })
  await expect(log).toBeVisible()
  await scan?.()
  await activate(log)
  // There is more to do in every Routine, so a rest starts: the Set is stored.
  await expect(page.getByRole('timer', { name: 'Rest timer' })).toBeVisible()
  await activate(homeLink(page))
  await expect(group).toBeVisible()
}

/** From Home to the page of the Plan, and there to another week. */
async function goToWeek(page: Page, activate: Activate, week: string) {
  await activate(planLink(page))
  await activate(page.getByRole('button', { name: week }))
  await activate(page.getByRole('button', { name: 'Go to this week' }))
  await expect(page.getByRole('button', { name: `${week}, this week` })).toBeFocused()
}

/** The week with nothing done in it yet. */
async function expectFreshWeek(page: Page, week: string) {
  const group = planGroup(page)
  await expect(group.getByText(week)).toBeVisible()
  await expect(group.getByRole('button', { name: 'Start Skill 1' })).toBeVisible()
  await expect(group.getByText('done this week')).toHaveCount(0)
}

for (const [how, activateFor] of [
  ['by pointer', () => click],
  ['by keyboard alone', byKeyboard],
] as const) {
  test(`a whole Cycle and the start of the next, ${how}`, async ({ page, expectScreen }) => {
    // Four Sessions and several scans.
    test.slow()
    const activate = activateFor(page)

    await addPlan(page, activate, () => expectScreen(planName))
    await expectScreen('Home')

    // One full day between two Hypertrophy Routines, so that each day has its own up next.
    const week1 = ['Skill 1', 'Hypertrophy 1', 'Skill 2', 'Hypertrophy 2']
    for (const [day, routine] of week1.entries()) {
      await page.clock.setFixedTime(at(4 + day))
      // Home looks at the date when it is opened.
      await page.reload()
      await trainUpNext(
        page,
        activate,
        routine,
        day === 0 ? () => expectScreen('Front lever hold') : undefined,
      )
    }

    await expectFreshWeek(page, 'Week 2 of 6')
    await expectScreen('Home')

    await page.clock.setFixedTime(at(8))
    await page.reload()
    await goToWeek(page, activate, 'Week 6, deload')
    await expectScreen(planName)
    await activate(page.getByRole('button', { name: 'Finish cycle' }))

    const advice = page.getByRole('region', { name: `${planName} is finished` })
    await expect(advice.getByText(/^6 weeks done\./)).toBeVisible()
    await expectScreen('Home')
    await activate(advice.getByRole('button', { name: 'Start another cycle' }))

    await expect(advice).toBeHidden()
    await expectFreshWeek(page, 'Week 1 of 6')
    await expectScreen('Home')
  })
}

test('a backup with a running Cycle is put back with Replace', async ({
  page,
  expectScreen,
  expectSheet,
}) => {
  test.slow()
  await addPlan(page, click)
  await goToWeek(page, click, 'Week 3')
  // Vertical pull has 3 Sets in week 3 of the Built-in plan.
  const routine = page.getByRole('region', { name: 'Hypertrophy 1' })
  const sets = routine.getByRole('status', { name: 'Sets of Pull-up in week 3' })
  await routine.getByRole('button', { name: 'Increase sets of Pull-up in week 3' }).click()
  await expect(sets).toHaveText('4')
  await homeLink(page).click()
  await trainUpNext(page, click, 'Skill 1')

  /** Week 3, Skill 1 done, Hypertrophy 1 up next with the changed Sets. */
  const expectAsSaved = async () => {
    const group = planGroup(page)
    await expect(group.getByText('Week 3 of 6')).toBeVisible()
    await expect(group.getByText('Up next', { exact: true })).toBeVisible()
    await expect(group.getByRole('button', { name: 'Start Hypertrophy 1' })).toBeVisible()
    await expect(group.getByRole('link', { name: /Skill 1 ?, done this week/ })).toBeVisible()
    await expect(group.getByText('4 × 8–12')).toBeVisible()
  }
  await expectAsSaved()

  await page.goto('/settings')
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save backup' }).click()
  const backup = await (await downloading).path()

  // Changed after the backup: one more Session, the Sets of week 3, and the week.
  await homeLink(page).click()
  await trainUpNext(page, click, 'Hypertrophy 1')
  await planLink(page).click()
  await routine.getByRole('button', { name: 'Increase sets of Pull-up in week 3' }).click()
  await expect(sets).toHaveText('5')
  await homeLink(page).click()
  await goToWeek(page, click, 'Week 5')
  await homeLink(page).click()
  await expect(planGroup(page).getByText('Week 5 of 6')).toBeVisible()

  await page.goto('/settings')
  const choosing = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Open backup' }).click()
  await (await choosing).setFiles(backup)
  // The label is the large target around the radio button.
  await page.getByRole('radio', { name: 'Replace' }).check()
  await expectSheet('Open backup')
  await page.getByRole('button', { name: 'Replace' }).click()
  await expect(page.getByText('All data replaced')).toBeVisible()

  await homeLink(page).click()
  await expectAsSaved()
  await expectScreen('Home')
  await planLink(page).click()
  await expect(page.getByRole('button', { name: 'Week 3, this week' })).toBeVisible()
  await expect(sets).toHaveText('4')
})
