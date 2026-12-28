import { expect, type Locator, type Page } from '@playwright/test'

/**
 * The steps that differ per layout (docs/testing.md). From 1024 px the app has a sidebar, below it
 * tabs.
 */
export const isDesktop = (page: Page) => (page.viewportSize()?.width ?? 0) >= 1024

/** The navigation: the sidebar or the tabs. */
export const mainNav = (page: Page) => page.getByRole('navigation', { name: 'Main' })

/** A Session in the list of History. On desktop the sidebar card has the Routine's name too. */
export const sessionRow = (page: Page, name: string) =>
  page.getByRole('main').getByRole('link', { name: new RegExp(name) })

/** How often Tab is pressed to reach History: the sidebar has the skip link before it. */
export const tabsToHistory = (page: Page) => (isDesktop(page) ? 3 : 2)

/** What has the colour of the surface: the column, or from 1024 px the content in it. */
export const surfaceElement = (page: Page) => page.locator(isDesktop(page) ? 'main' : '#root > div')

/** Goes back to today's Session: by the sidebar card, or by the Continue card on Home. */
export async function continueSession(page: Page, name: string) {
  await (
    isDesktop(page)
      ? mainNav(page).getByRole('link', { name: new RegExp(`^${name}`) })
      : page.getByRole('link', { name: 'Continue' })
  ).click()
}

/** The heading level of a summary or of charts: on desktop they stand beside their list. */
export const besideListLevel = (page: Page) => (isDesktop(page) ? 2 : 1)

/** A Prescription has "Done" on a phone. In the desktop panel a change is in the draft at once. */
export async function finishPrescription(page: Page) {
  if (!isDesktop(page)) await page.getByRole('button', { name: 'Done' }).click()
}

/** The ladder is a sheet of its own on a phone. On desktop it stands below the Prescription. */
export async function openLadder(page: Page) {
  if (!isDesktop(page)) await page.getByRole('button', { name: 'Progression steps' }).click()
}

export async function closeLadder(page: Page) {
  if (isDesktop(page)) return
  await page
    .getByRole('dialog', { name: 'Progression steps' })
    .getByRole('button', { name: 'Close' })
    .click()
}

/**
 * What is being edited in a Routine: a sheet on a phone, to be scanned as one, and a part of the
 * screen on desktop.
 */
export async function expectEditing(
  page: Page,
  title: string,
  {
    expectScreen,
    expectSheet,
  }: Record<'expectScreen' | 'expectSheet', (title: string) => Promise<void>>,
  screen = 'New routine',
) {
  if (!isDesktop(page)) return expectSheet(title)
  await expect(editingPart(page, title)).toBeVisible()
  await expectScreen(screen)
}

/** The sheet or the part of the panel with this title. */
export const editingPart = (page: Page, title: string) =>
  page.getByRole(isDesktop(page) ? 'region' : 'dialog', { name: title })

/**
 * Makes the new Exercise and waits for the list to choose from to go. A sheet closing does not tell
 * that on desktop, where there is none.
 */
export async function createExercise(page: Page) {
  const create = page.getByRole('button', { name: 'Create exercise' })
  await create.click()
  await expect(create).toHaveCount(0)
}

/** Brings the Exercises of the Session up. On desktop they are beside the logging screen. */
export async function openExercises(page: Page, by: 'click' | 'keyboard' = 'click') {
  if (isDesktop(page)) return
  const button = page.getByRole('button', { name: 'All exercises' })
  await (by === 'click' ? button.click() : button.press('Enter'))
}

/** Where the focus is after a change to the Exercises of a Session. */
export const afterExerciseChange = (page: Page) =>
  page.getByRole('button', { name: isDesktop(page) ? 'Log set' : 'All exercises' })

/**
 * dnd-kit swallows clicks for 50 ms after a drag, so that the drag does not count as one. No person
 * is that fast, a test is.
 */
export const clicksCountAgain = (page: Page) => page.waitForTimeout(100)

/** Drags with the mouse, in steps: a drag only starts after a few pixels, and then goes on. */
export async function dragWithMouse(page: Page, row: Locator, to: Locator) {
  const from = (await row.boundingBox())!
  const target = (await to.boundingBox())!
  // By its middle left of centre, which is the content of a row and not one of its buttons.
  const x = from.x + from.width / 3
  // Waits, as `dragTo` does, until the row is there to be taken and nothing moves over it.
  await row.hover({ position: { x: from.width / 3, y: from.height / 2 } })
  await page.mouse.down()
  await page.mouse.move(x, target.y + target.height / 2, { steps: 10 })
  await page.mouse.up()
  await clicksCountAgain(page)
}
