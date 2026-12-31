import type { Page } from '@playwright/test'
import { expect, goOnWithoutInstalling, test } from './fixtures.ts'
import {
  continueSession,
  createExercise,
  editingPart,
  finishPrescription,
  isDesktop,
  mainNav,
  openExercises,
} from './layout.ts'

/** What moved: the View Transitions that started within the screen, and the Sets that popped. */
interface Seen {
  transitions: { move: string; animations: string[] }[]
  pops: string[]
}

async function watchMovement(page: Page) {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.addInitScript(() => {
    const seen: Seen = { transitions: [], pops: [] }
    Object.assign(window, { seen })
    const start = document.startViewTransition.bind(document)
    document.startViewTransition = (update) => {
      const transition = start(update)
      const move = document.documentElement.dataset.move ?? ''
      if (['set', 'next-exercise', 'previous-exercise', 'rest-end'].includes(move)) {
        const entry = { move, animations: [] as string[] }
        seen.transitions.push(entry)
        transition.ready.then(
          () => {
            entry.animations = document
              .getAnimations()
              .flatMap((each) =>
                each instanceof CSSAnimation
                  ? [`${(each.effect as KeyframeEffect).pseudoElement} ${each.animationName}`]
                  : [],
              )
          },
          () => {},
        )
      }
      return transition
    }
    document.addEventListener(
      'animationstart',
      (event) => {
        if (event.animationName === 'pop')
          seen.pops.push((event.target as Element).getAttribute('aria-label') ?? '')
      },
      true,
    )
  })
}

const seen = (page: Page) => page.evaluate(() => (window as unknown as { seen: Seen }).seen)
const moves = async (page: Page) => (await seen(page)).transitions.map(({ move }) => move)
const set = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const logSet = (page: Page) => page.getByRole('button', { name: 'Log set' })

/** Time for an animation that is about to start to say so. */
const twoFrames = (page: Page) =>
  page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  )

/** Waits until a View Transition is over. */
const settled = (page: Page) => expect(page.locator('html')).not.toHaveAttribute('data-move', /./)

/** Starts a Session of two Exercises, each of 3 Sets of 5 reps, the first with a rest. */
async function startSession(page: Page) {
  await page.goto('/routines/new')
  await goOnWithoutInstalling(page)
  await page.getByRole('textbox', { name: 'Name' }).fill('Pull day')
  for (const name of ['Pull-up', 'Row']) {
    await page.getByRole('button', { name: 'Add exercise' }).click()
    await page.getByRole('textbox', { name: 'New exercise' }).fill(name)
    await createExercise(page)
  }
  await page.getByRole('button', { name: /^Pull-up/ }).click()
  await expect(editingPart(page, 'Pull-up')).toBeVisible()
  await page.getByRole('button', { name: 'Increase rest from' }).click()
  await finishPrescription(page)
  await page.getByRole('button', { name: 'Save routine' }).click()
  await page.getByRole('button', { name: 'Start Pull day' }).click()
  await expect(page.getByRole('heading', { name: 'Pull-up' })).toBeVisible()
}

test('logging a Set moves the screen on, to the next Set and the next Exercise', async ({
  page,
}) => {
  await watchMovement(page)
  await startSession(page)
  const full = !isDesktop(page)

  await logSet(page).click()
  await expect(set(page, 'Set 2, empty')).toHaveAttribute('aria-current', 'true')
  await settled(page)
  await expect(set(page, 'Set 1, 5 reps')).toBeVisible()
  await expect(page.getByRole('timer', { name: 'Rest timer' })).toBeVisible()
  let now = await seen(page)
  expect(now.transitions.map(({ move }) => move)).toEqual(['set'])
  if (full) {
    expect(now.pops).toEqual(['Set 1, 5 reps'])
    expect(now.transitions[0]!.animations).toEqual(
      expect.arrayContaining([
        '::view-transition-old(log-number) log-roll-out',
        '::view-transition-new(log-number) log-roll-in',
        '::view-transition-new(log-ring) log-grow-in',
      ]),
    )
  } else {
    expect(now.pops).toEqual([])
    // The fade: the whole page, and no part of it by itself.
    expect(now.transitions[0]!.animations.join()).toContain('::view-transition-new(root)')
    expect(now.transitions[0]!.animations.join()).not.toContain('log-')
  }

  // Choosing a Set by hand moves in the same way, and choosing it again does not.
  await set(page, 'Set 1, 5 reps').click()
  await expect(set(page, 'Set 1, 5 reps')).toHaveAttribute('aria-current', 'true')
  await settled(page)
  await set(page, 'Set 1, 5 reps').click()
  await set(page, 'Set 2, empty').click()
  await expect(set(page, 'Set 2, empty')).toHaveAttribute('aria-current', 'true')
  await settled(page)
  expect(await moves(page)).toEqual(['set', 'set', 'set'])

  await logSet(page).click()
  await expect(set(page, 'Set 3, empty')).toHaveAttribute('aria-current', 'true')
  await settled(page)
  await logSet(page).click()
  await expect(page.getByRole('heading', { name: 'Row' })).toBeVisible()
  await settled(page)
  now = await seen(page)
  expect(now.transitions.map(({ move }) => move)).toEqual([
    'set',
    'set',
    'set',
    'set',
    'next-exercise',
  ])
  if (full) expectExerciseMove(now.transitions.at(-1)!.animations)
  // Neither the other Exercise nor its Sets pop.
  expect(now.pops).toEqual(full ? ['Set 1, 5 reps', 'Set 2, 5 reps'] : [])

  // A screen that opens with logged Sets does not pop them.
  await page.reload()
  await expect(set(page, 'Set 1, empty')).toBeVisible()
  for (const place of ['Set 2, empty', 'Set 3, empty']) {
    await logSet(page).click()
    await expect(set(page, place)).toHaveAttribute('aria-current', 'true')
    await settled(page)
  }
  // The last Set of the Session leads to the summary, without a transition of the logging screen.
  await logSet(page).click()
  await expect(page.getByRole('list', { name: 'Logged', exact: true })).toContainText('5 · 5 · 5')
  expect(await moves(page)).toEqual(['set', 'set'])
})

/** Only what is about the Exercise slides: the check button and the page around it stay as they are. */
function expectExerciseMove(animations: string[]) {
  for (const part of ['log-title', 'log-dose', 'log-extras', 'log-value', 'log-sets']) {
    // The old and the new cross over.
    expect(animations).toEqual(
      expect.arrayContaining([
        `::view-transition-old(${part}) log-exercise-out`,
        `::view-transition-new(${part}) log-exercise-in`,
      ]),
    )
  }
  const names = animations.join()
  // The tabs have a layer of their own, above what slides.
  expect(names).toContain('::view-transition-group(log-tabs)')
  for (const still of [
    'old(root)',
    'new(root)',
    'old(log-check)',
    'new(log-check)',
    '(log-tabs) log-',
  ])
    expect(names).not.toContain(still)
}

test('the last Set of an Exercise brings an earlier one in from its side', async ({ page }) => {
  await watchMovement(page)
  await startSession(page)
  await openExercises(page)
  await page
    .getByRole('list', { name: 'In this session' })
    .getByRole('button', { name: /^Row/ })
    .click()
  await expect(page.getByRole('heading', { level: 1, name: 'Row' })).toBeVisible()
  await settled(page)
  for (const next of ['Set 2, empty', 'Set 3, empty']) {
    await logSet(page).click()
    await expect(set(page, next)).toHaveAttribute('aria-current', 'true')
    await settled(page)
  }

  await logSet(page).click()

  await expect(page.getByRole('heading', { level: 1, name: 'Pull-up' })).toBeVisible()
  await settled(page)
  const last = (await seen(page)).transitions.at(-1)!
  expect(last.move).toBe('previous-exercise')
  if (!isDesktop(page)) expectExerciseMove(last.animations)
})

const restTimer = (page: Page) => page.getByRole('timer', { name: 'Rest timer' })

/** The three ways to end a rest, each from a rest that runs, and where the focus goes. */
const endings: {
  way: string
  button: string
  focus: string
  /** Brings a running rest to where the button shows. */
  prepare: (page: Page) => Promise<unknown>
}[] = [
  { way: 'Skip rest', button: 'Skip rest', focus: 'Log set', prepare: async () => {} },
  {
    way: 'Close',
    button: 'Close rest timer',
    focus: 'Log set',
    // As if the rest passed long ago.
    prepare: async (page) => {
      await page.evaluate(() => {
        const timer = JSON.parse(localStorage.getItem('rest-timer')!) as object
        localStorage.setItem('rest-timer', JSON.stringify({ ...timer, startedAt: 0 }))
      })
      await page.reload()
    },
  },
  {
    way: 'taking back its Set',
    button: 'Take back set 1',
    focus: 'Undo',
    prepare: (page) => set(page, 'Set 1, 5 reps').click(),
  },
]

/** Logs a Set, and leaves the screen where the button to end its rest is. */
async function restFor(page: Page, { button, prepare }: (typeof endings)[number]) {
  await logSet(page).click()
  await expect(restTimer(page)).toBeVisible()
  await settled(page)
  await prepare(page)
  await expect(page.getByRole('button', { name: button })).toBeVisible()
  await settled(page)
}

/** The rest is gone, the screen is as without one, and the focus is where the athlete goes on. */
async function expectRestOver(page: Page, focus: string) {
  await expect(restTimer(page)).toHaveCount(0)
  await expect(page.getByRole('button', { name: focus })).toBeFocused()
  await expect(page.getByRole('button', { name: 'Exercise note, none' })).toBeVisible()
  await settled(page)
}

for (const ending of endings) {
  const { way, button, focus } = ending
  test(`the ring of the Rest timer leaves with movement on ${way}`, async ({ page }) => {
    await watchMovement(page)
    await startSession(page)
    await restFor(page, ending)
    const before = (await seen(page)).transitions.length

    await page.getByRole('button', { name: button }).click()

    await expectRestOver(page, focus)
    const after = (await seen(page)).transitions.slice(before)
    expect(after.map(({ move }) => move)).toEqual(['rest-end'])
    const animations = after[0]!.animations.join()
    if (isDesktop(page)) {
      // The fade: the whole page, and no part of it by itself.
      expect(animations).toContain('::view-transition-old(root)')
      expect(animations).not.toContain('log-')
    } else {
      expect(animations).toContain('::view-transition-old(log-ring) log-shrink-away')
      // The rest glides to its place.
      expect(animations).toContain('::view-transition-group(log-check)')
      expect(animations).not.toContain('log-roll')
    }
  })

  test(`with reduced motion nothing moves on ${way}`, async ({ page }) => {
    await watchMovement(page)
    await startSession(page)
    await restFor(page, ending)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'off')
    const before = (await seen(page)).transitions.length

    await page.getByRole('button', { name: button }).click()

    await expectRestOver(page, focus)
    expect((await seen(page)).transitions).toHaveLength(before)
  })
}

test('taking back a Set that did not start the rest leaves the ring', async ({ page }) => {
  await watchMovement(page)
  await startSession(page)
  for (const next of ['Set 2, empty', 'Set 3, empty']) {
    await logSet(page).click()
    await expect(set(page, next)).toHaveAttribute('aria-current', 'true')
    await settled(page)
  }
  await set(page, 'Set 1, 5 reps').click()
  await settled(page)

  await page.getByRole('button', { name: 'Take back set 1' }).click()

  await expect(page.getByRole('button', { name: 'Undo' })).toBeFocused()
  await expect(restTimer(page)).toBeVisible()
  expect(await moves(page)).not.toContain('rest-end')
})

test('another Exercise on screen does not pop its logged Sets', async ({ page }) => {
  await watchMovement(page)
  await startSession(page)
  await logSet(page).click()
  await settled(page)

  // What the helper for lists goes by: another Exercise is another list.
  const sets = page.getByRole('group', { name: 'Sets' })
  const listName = () => sets.getAttribute('data-motion-list')
  const pullUp = await listName()

  // To an Exercise without a logged Set, and back.
  for (const name of ['Row', 'Pull-up']) {
    await openExercises(page)
    await page
      .getByRole('list', { name: 'In this session' })
      .getByRole('button', { name: new RegExp(`^${name}`) })
      .click()
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
    await expect.poll(async () => (await listName()) === pullUp).toBe(name === 'Pull-up')
  }

  await expect(set(page, 'Set 1, 5 reps')).toBeVisible()
  await twoFrames(page)
  expect((await seen(page)).pops).toEqual(isDesktop(page) ? [] : ['Set 1, 5 reps'])
})

test('after a change of screen the next Set still moves', async ({ page }) => {
  await watchMovement(page)
  await startSession(page)
  await logSet(page).click()
  await settled(page)

  // Away over another tab, and back into the Session.
  for (const name of ['History', 'Home']) {
    await mainNav(page).getByRole('link', { name }).click()
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
    await settled(page)
  }
  await continueSession(page, 'Pull day')
  await expect(set(page, 'Set 2, empty')).toHaveAttribute('aria-current', 'true')
  await settled(page)
  // The screen changes have movements of their own, some with the same names.
  const before = (await seen(page)).transitions.length

  await logSet(page).click()

  await expect(set(page, 'Set 3, empty')).toHaveAttribute('aria-current', 'true')
  await settled(page)
  await twoFrames(page)
  const { transitions, pops } = await seen(page)
  const after = transitions.slice(before)
  expect(after.map(({ move }) => move)).toEqual(['set'])
  if (isDesktop(page)) {
    expect(after[0]!.animations.join()).toContain('::view-transition-new(root)')
    expect(pops).toEqual([])
  } else {
    expect(after[0]!.animations).toContain('::view-transition-new(log-number) log-roll-in')
    expect(pops).toEqual(['Set 1, 5 reps', 'Set 2, 5 reps'])
  }
})

test('a Set logged during the movement is stored in its own place', async ({ page }) => {
  await watchMovement(page)
  await startSession(page)

  await logSet(page).focus()
  await page.keyboard.press('Enter')
  // Halfway: paused, so that the next tap falls in the movement on any machine. A View Transition
  // that moves has stored the Set: the pop alone starts before that.
  await page.waitForFunction(() => {
    const all = document.getAnimations()
    const moving = all.some((each) => (each.effect as KeyframeEffect).pseudoElement !== null)
    if (moving) all.forEach((each) => each.pause())
    return moving
  })
  await page.getByRole('textbox', { name: 'Reps' }).fill('7')
  await page.keyboard.press('Tab')
  await logSet(page).press('Enter')

  await expect(set(page, 'Set 2, 7 reps')).toBeVisible()
  await expect(set(page, 'Set 1, 5 reps')).toBeVisible()
  await expect(set(page, 'Set 3, empty')).toHaveAttribute('aria-current', 'true')
  await page.evaluate(() => document.getAnimations().forEach((each) => each.play()))
  await settled(page)
})

test('Enter right after choosing another Set does not log the one before it', async ({ page }) => {
  await watchMovement(page)
  await startSession(page)

  // In one task, so that the choice is not yet on screen.
  await page.evaluate(() => {
    for (const key of ['ArrowRight', 'Enter'])
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
  })

  await expect(set(page, 'Set 2, empty')).toHaveAttribute('aria-current', 'true')
  await settled(page)
  await expect(set(page, 'Set 1, empty')).toBeVisible()
})

test('a Set that cannot be stored says so, also with movement', async ({ page }) => {
  await watchMovement(page)
  await startSession(page)
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException('Broken for this test', 'UnknownError')
    }
  })

  await logSet(page).click()

  await expect(page.getByRole('alert')).toHaveText('This was not saved. Try again.')
  await expect(set(page, 'Set 1, empty')).toHaveAttribute('aria-current', 'true')
  await settled(page)
})

test('without View Transitions, and with reduced motion, a Set is logged as ever', async ({
  page,
}) => {
  await watchMovement(page)
  await startSession(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })

  await logSet(page).click()
  await expect(set(page, 'Set 2, empty')).toHaveAttribute('aria-current', 'true')
  expect(await seen(page)).toEqual({ transitions: [], pops: [] })
  // Nor does it pop when movement is allowed later.
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(page.locator('html')).not.toHaveAttribute('data-motion', 'off')
  await twoFrames(page)
  expect((await seen(page)).pops).toEqual([])

  await page.addInitScript(() => {
    Object.assign(document, { startViewTransition: undefined })
  })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.reload()
  await logSet(page).click()
  await expect(set(page, 'Set 3, empty')).toHaveAttribute('aria-current', 'true')
  await expect(set(page, 'Set 2, 5 reps')).toBeVisible()
})
