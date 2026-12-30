import type { Page } from '@playwright/test'
import { expect, goOnWithoutInstalling, test } from './fixtures.ts'
import { createExercise, isDesktop } from './layout.ts'

/** Keeps the name of every movement, and while `hold` is set stops it where it starts. */
async function watchMovements(page: Page) {
  await page.evaluate(() => {
    const movements = { seen: [] as string[], hold: false }
    Object.assign(window, { movements })
    // Called on its own element again below.
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const animate = Element.prototype.animate
    Element.prototype.animate = function (frames, options) {
      const animation = animate.call(this, frames, options)
      // What only keeps the card out of sight until it starts is no movement.
      if (animation.id.startsWith('unfold-') && animation.id !== 'unfold-wait') {
        movements.seen.push(animation.id)
        if (movements.hold) animation.pause()
      }
      return animation
    }
  })
}

type Watched = Window & { movements: { seen: string[]; hold: boolean } }

/** The kinds of movement since the last call. */
const movements = (page: Page) =>
  page.evaluate(() => [...new Set((window as unknown as Watched).movements.seen.splice(0))].sort())

const holdMovements = (page: Page) =>
  page.evaluate(() => void ((window as unknown as Watched).movements.hold = true))

const finishMovements = (page: Page) =>
  page.evaluate(() => {
    ;(window as unknown as Watched).movements.hold = false
    document.getAnimations().forEach((animation) => animation.finish())
  })

const shareButton = (page: Page) => page.getByRole('button', { name: 'Share routine' })
const card = (page: Page) => page.getByRole('region', { name: 'Share this routine' })

async function openEditor(page: Page) {
  await page.goto('/routines/new')
  await goOnWithoutInstalling(page)
  await page.getByRole('textbox', { name: 'Name' }).fill('Core')
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await page.getByRole('textbox', { name: 'New exercise' }).fill('Plank')
  await createExercise(page)
  await page.getByRole('button', { name: 'Save routine' }).click()
  await page.getByRole('link', { name: 'Core' }).click()
  await expect(shareButton(page)).toBeVisible()
  await watchMovements(page)
}

/** Nothing moves it any more, and nothing of a movement is left on it. */
async function expectStill(page: Page) {
  await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0)
  await expect(card(page)).toHaveCSS('clip-path', 'none')
  await expect(card(page)).toHaveCSS('opacity', '1')
}

test(
  'the card for sharing spreads from its button, and closes',
  { tag: '@smoke' },
  async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await openEditor(page)
    const [opening, closing] = isDesktop(page)
      ? [['unfold-fade'], ['unfold-fade']]
      : [
          ['unfold-circle', 'unfold-room', 'unfold-row'],
          ['unfold-circle', 'unfold-room'],
        ]

    await shareButton(page).click()
    await expect.poll(() => movements(page)).toEqual(opening)
    await expect(page.getByText(/TrueBeta opens this link until/)).toBeVisible()
    await expectStill(page)

    await page.getByRole('radio', { name: '7 days' }).focus()
    await holdMovements(page)
    await page.keyboard.press('Escape')
    await expect.poll(() => movements(page)).toEqual(closing)
    await expect(shareButton(page)).toBeFocused()
    await expect(shareButton(page)).toHaveAttribute('aria-expanded', 'false')
    // Still there, and out of reach.
    await page
      .locator('[inert] input')
      .first()
      .evaluate((input: HTMLElement) => input.focus())
    await expect(shareButton(page)).toBeFocused()

    await finishMovements(page)
    await expect(card(page)).toHaveCount(0)
    await expect(shareButton(page)).toBeFocused()
  },
)

test('closing and opening again halfway ends in the right state', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await openEditor(page)
  const share = shareButton(page)

  // Closed while it opens.
  await holdMovements(page)
  await share.click()
  await expect.poll(() => movements(page)).not.toEqual([])
  await share.click()
  await expect.poll(() => movements(page)).not.toEqual([])
  await finishMovements(page)
  await expect(card(page)).toHaveCount(0)

  // Opened again while it closes.
  await share.click()
  await expect(card(page)).toBeVisible()
  await expectStill(page)
  await holdMovements(page)
  await share.click()
  await expect.poll(() => movements(page)).not.toEqual([])
  await share.click()
  await expect.poll(() => movements(page)).not.toEqual([])
  await finishMovements(page)

  await expectStill(page)
  await expect(share).toHaveAttribute('aria-expanded', 'true')
  await page.getByText('30 days').click()
  await expect(page.getByRole('radio', { name: '30 days' })).toBeChecked()
})

test('with reduced motion the card is there and gone at once', async ({ page }) => {
  await openEditor(page)

  await shareButton(page).click()
  await expect(card(page)).toBeVisible()
  await shareButton(page).click()
  await expect(card(page)).toHaveCount(0)

  expect(await movements(page)).toEqual([])
})
