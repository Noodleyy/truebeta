import type { Page } from '@playwright/test'
import { expect, test } from './fixtures.ts'
import { createExercise, mainNav, openExercises } from './layout.ts'

// Crossing 1024 px keeps the screen mounted: nothing typed, open or running is lost. One width on
// each side of it, in Firefox desktop (docs/testing.md).

/** The links of the sidebar or the tabs, also behind an open dialog. */
const navLinks = (page: Page) =>
  page
    .getByRole('navigation', { name: 'Main', includeHidden: true })
    .getByRole('link', { includeHidden: true })

async function narrow(page: Page) {
  await page.setViewportSize({ width: 1023, height: 800 })
  await expect(navLinks(page).filter({ hasText: 'Settings' })).toHaveCount(0)
}

async function wide(page: Page) {
  await page.setViewportSize({ width: 1024, height: 800 })
  await expect(navLinks(page).filter({ hasText: 'Settings' })).toHaveCount(1)
}

/** There and back, with what has to be there on both sides. */
async function cross(page: Page, stillThere: () => Promise<void>) {
  await narrow(page)
  await stillThere()
  await wide(page)
  await stillThere()
}

async function addExercise(page: Page, name: string, measure: 'Reps' | 'Seconds') {
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await page.getByRole('textbox', { name: 'New exercise' }).fill(name)
  await page.getByRole('radio', { name: measure }).check({ force: true })
  await createExercise(page)
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 800 })
  await page.goto('/routines/new')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
})

test('1023 px has the tabs and 1024 px the sidebar', async ({ page }) => {
  await narrow(page)
  await expect(mainNav(page).getByRole('link', { name: 'Settings' })).toHaveCount(0)

  await wide(page)
  await expect(mainNav(page).getByRole('link', { name: 'Settings' })).toBeVisible()
})

test('a half-typed Routine name and the choice of an Exercise survive', async ({ page }) => {
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Pull d')
  await page.getByRole('textbox', { name: 'New exercise' }).fill('Pull-')

  // A part of the panel on one side, a dialog on the other.
  await narrow(page)
  await expect(page.getByRole('dialog', { name: 'Add exercise' })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'New exercise' })).toHaveValue('Pull-')
  await wide(page)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('textbox', { name: 'New exercise' })).toHaveValue('Pull-')
  await expect(page.getByRole('textbox', { name: 'Name', exact: true })).toHaveValue('Pull d')
})

test('an open Prescription survives, from either side', async ({ page }) => {
  await addExercise(page, 'Pull-up', 'Reps')
  const tempo = page.getByRole('textbox', { name: 'Tempo' })
  const step = page.getByRole('textbox', { name: 'New step' })
  await tempo.fill('30')
  await step.fill('Kne')

  await cross(page, async () => {
    await expect(tempo).toHaveValue('30')
    await expect(step).toHaveValue('Kne')
  })

  // Opened on the narrow side, and still open on the way back from it.
  await narrow(page)
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('button', { name: /^Pull-up/ }).click()
  await tempo.fill('301')
  await wide(page)
  await expect(tempo).toHaveValue('301')
  await narrow(page)
  await expect(page.getByRole('dialog', { name: 'Pull-up' })).toBeVisible()
})

test('the list to swap an Exercise, and what was filled in before it, survive', async ({
  page,
}) => {
  await addExercise(page, 'Pull-up', 'Reps')
  await narrow(page)
  await page.getByRole('button', { name: 'Increase sets to' }).click()
  await page.getByRole('button', { name: 'Swap Pull-up' }).click()
  const list = page.getByRole('heading', { level: 2, name: 'Swap Pull-up' })

  // Over the sheet on one side, in the panel on the other.
  await wide(page)
  await expect(list).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await narrow(page)
  await expect(page.getByRole('dialog', { name: 'Swap Pull-up' })).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(list).toHaveCount(0)
  await expect(page.getByRole('status', { name: 'Sets to' })).toHaveText('4')
})

test('an open dialog survives', async ({ page }) => {
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Pull day')
  await addExercise(page, 'Pull-up', 'Reps')
  await page.getByRole('button', { name: 'Save routine' }).click()
  await page.getByRole('button', { name: 'Start Pull day' }).click()
  await page.getByRole('button', { name: 'RPE' }).click()

  await cross(page, async () => {
    await expect(page.getByRole('dialog', { name: 'RPE' })).toBeVisible()
  })
})

test('a running Hold timer survives', async ({ page }) => {
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Core')
  await addExercise(page, 'Plank', 'Seconds')
  await page.getByRole('button', { name: 'Save routine' }).click()
  await page.getByRole('button', { name: /^Start (?!hold)(?!empty)/ }).click()
  await page.getByRole('button', { name: 'Start hold timer' }).click()
  const timer = page.getByRole('dialog', { name: 'Hold timer' })
  await expect(timer).toContainText('of 10 seconds', { timeout: 15_000 })

  await cross(page, async () => {
    await expect(timer).toContainText(/Hold|Target reached/)
    await expect(timer).not.toContainText('Get ready')
  })
})

test('a running Rest timer survives, and the Session card follows the layout', async ({ page }) => {
  await addExercise(page, 'Pull-up', 'Reps')
  await page.getByRole('button', { name: /^Pull-up/ }).click()
  await page.getByRole('textbox', { name: 'Rest from' }).fill('600')
  await page.getByRole('textbox', { name: 'Rest to' }).fill('600')
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Pull day')
  await page.getByRole('button', { name: 'Save routine' }).click()
  await page.getByRole('button', { name: 'Start Pull day' }).click()
  await page.getByRole('button', { name: 'Log set' }).click()

  const timer = page.getByRole('timer', { name: 'Rest timer' })
  const card = mainNav(page).getByRole('link', { name: /^Pull day/ })
  await expect(card).toContainText(/Rest \d+:\d\d/)
  await cross(page, async () => {
    await expect(timer).toContainText(/(10:00|9:\d\d)/)
  })

  // On Home the card of the sidebar takes the place of the Continue card, and the other way round.
  await mainNav(page).getByRole('link', { name: 'Home' }).click()
  const resume = page.getByRole('link', { name: 'Continue' })
  await expect(card).toBeVisible()
  await expect(resume).toHaveCount(0)
  await narrow(page)
  await expect(resume).toBeVisible()
  await wide(page)
  await expect(resume).toHaveCount(0)
  await expect(card).toContainText(/Rest \d+:\d\d/)
})

test('a note beside History and the table beside Progress survive', async ({ page }) => {
  await addExercise(page, 'Pull-up', 'Reps')
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Pull day')
  await page.getByRole('button', { name: 'Save routine' }).click()
  await page.getByRole('button', { name: 'Start Pull day' }).click()
  await page.getByRole('button', { name: 'Log set' }).click()

  await mainNav(page).getByRole('link', { name: 'History' }).click()
  await page.getByRole('list', { name: 'Sessions' }).getByRole('link').click()
  const note = page.getByRole('textbox', { name: 'Note' })
  await note.pressSequentially('Strong')
  await cross(page, async () => {
    await expect(note).toHaveValue('Strong')
    await expect(note).toBeFocused()
  })

  await mainNav(page).getByRole('link', { name: 'Progress' }).click()
  // Chosen, so that the phone layout shows it too.
  await page.getByRole('list', { name: 'Exercises' }).getByRole('link').click()
  await page.getByRole('button', { name: 'Show table' }).click()
  await cross(page, async () => {
    await expect(page.getByRole('table')).toBeVisible()
  })
})

test('the summary right after finishing and an Undo message survive', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Pull day')
  await addExercise(page, 'Pull-up', 'Reps')
  await page.getByRole('button', { name: 'Save routine' }).click()
  await page.getByRole('button', { name: /^Start (?!hold)(?!empty)/ }).click()
  await page.getByRole('button', { name: 'Log set' }).click()
  await page.getByRole('button', { name: /^Set 1, / }).click()
  await page.getByRole('button', { name: 'Take back set 1' }).click()
  await cross(page, async () => {
    await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible()
  })
  await page.getByRole('button', { name: 'Undo' }).click()

  await openExercises(page)
  await page.getByRole('link', { name: 'Finish' }).click()
  const holds = page.getByTestId('falling-holds')
  await expect(holds).toBeAttached()

  // Only just after finishing: the app forgets it on leaving the summary. It stands alone, without
  // the list of History, on both sides.
  await cross(page, async () => {
    await expect(holds).toBeAttached()
    await expect(page.getByRole('list', { name: 'Sessions' })).toHaveCount(0)
  })
})

test('a typed number and the open list of Exercises survive on the logging screen', async ({
  page,
}) => {
  await page.getByRole('textbox', { name: 'Name' }).fill('Pull day')
  await addExercise(page, 'Pull-up', 'Reps')
  await page.getByRole('button', { name: 'Save routine' }).click()
  await page.getByRole('button', { name: 'Start Pull day' }).click()
  const number = page.getByRole('textbox', { name: 'Reps' })
  await number.fill('12')

  const aside = page.getByRole('region', { name: 'Exercises' })
  await narrow(page)
  await expect(aside).toHaveCount(0)
  await expect(number).toHaveValue('12')
  await page.getByRole('button', { name: 'All exercises' }).click()
  const sheet = page.getByRole('dialog', { name: 'Exercises' })
  await wide(page)
  await expect(sheet).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(aside).toBeVisible()
  await expect(number).toHaveValue('12')
})

test('the focused button keeps the focus, with a tooltip only where it has no word', async ({
  page,
}) => {
  const look = page.getByRole('button', { name: 'Icon and colour' })
  const paste = page.getByRole('button', { name: 'Paste a shared routine' })
  const back = page.getByRole('link', { name: 'Back' })
  await back.focus()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Shift+Tab')

  await narrow(page)
  await expect(back).toBeFocused()
  // A button with its words, above the name: no tooltip.
  await page.keyboard.press('Tab')
  await expect(paste).toBeFocused()
  await expect(page.getByRole('tooltip')).toBeHidden()
  await page.keyboard.press('Tab')
  await expect(look).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(paste).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(page.getByRole('tooltip')).toHaveText('Back')

  await wide(page)
  await expect(back).toBeFocused()
  await expect(page.getByRole('tooltip')).toBeHidden()
})

test("Home's open backup survives, as its columns become one", async ({ page }) => {
  await page.goto('/')
  const choosing = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Open backup' }).click()
  await (await choosing).setFiles('src/test/fixtures/export-v1.json')
  const preview = page.getByRole('dialog', { name: 'Open backup' })
  await page.getByRole('radio', { name: 'Replace' }).check()

  await cross(page, async () => {
    await expect(preview).toBeVisible()
    await expect(page.getByRole('radio', { name: 'Replace' })).toBeChecked()
  })
})

test('an open backup on Settings survives, and About moves beside it and back', async ({
  page,
}) => {
  await page.goto('/settings')
  const choosing = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Open backup' }).click()
  await (await choosing).setFiles('src/test/fixtures/export-v1.json')
  const sheet = page.getByRole('dialog', { name: 'Open backup' })
  await sheet.getByRole('radio', { name: 'Replace' }).check()

  await cross(page, async () => {
    await expect(sheet.getByRole('radio', { name: 'Replace' })).toBeChecked()
  })

  await page.keyboard.press('Escape')
  const about = page.getByRole('region', { name: 'About this app' })
  const link = page.getByRole('link', { name: 'About this app' })
  await expect(about).toBeVisible()
  await expect(link).toHaveCount(0)
  await narrow(page)
  await expect(link).toBeVisible()
  await expect(about).toHaveCount(0)
})

test('a measurement that is being filled in survives', async ({ page }) => {
  await page.goto('/pancake/measure')
  await page.getByRole('textbox', { name: 'Angle in degrees' }).fill('61')
  await page.getByRole('checkbox', { name: 'Nose' }).check()
  await page.getByRole('textbox', { name: /Note/ }).fill('Cold')

  await cross(page, async () => {
    await expect(page.getByRole('textbox', { name: 'Angle in degrees' })).toHaveValue('61')
    await expect(page.getByRole('checkbox', { name: 'Nose' })).toBeChecked()
    await expect(page.getByRole('textbox', { name: /Note/ })).toHaveValue('Cold')
  })
})
