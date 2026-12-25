import type { Page } from '@playwright/test'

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

/** Brings the Exercises of the Session up. On desktop they are beside the logging screen. */
export async function openExercises(page: Page, by: 'click' | 'keyboard' = 'click') {
  if (isDesktop(page)) return
  const button = page.getByRole('button', { name: 'All exercises' })
  await (by === 'click' ? button.click() : button.press('Enter'))
}

/** Where the focus is after a change to the Exercises of a Session. */
export const afterExerciseChange = (page: Page) =>
  page.getByRole('button', { name: isDesktop(page) ? 'Log set' : 'All exercises' })
