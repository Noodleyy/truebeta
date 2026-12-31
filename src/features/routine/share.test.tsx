import { act, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
// eslint-disable-next-line no-restricted-imports -- to read the ids of the steps it made
import { db } from '../../data/db.ts'
import { addStep, createExercise, renameExercise } from '../../data/exercises.ts'
import { createRoutine, type Prescription } from '../../data/routines.ts'
import { makeShareLink, readShareLink } from '../../data/shareLink.ts'
import { renderApp } from '../../test/renderApp.tsx'

async function aRoutine() {
  const exercise = await createExercise({ name: 'Pull-up', measureType: 'reps' })
  const routine = await createRoutine({
    name: 'Pull day',
    icon: 'power',
    colour: 2,
    prescriptions: [
      { id: 'p', exerciseId: exercise.id, sets: { min: 3, max: 3 }, amount: { min: 5, max: 5 } },
    ],
  })
  return { exercise, routine }
}

const shareButton = () => screen.findByRole('button', { name: 'Share routine' })
const card = () => screen.queryByRole('region', { name: 'Share this routine' })
const until = (day: string) =>
  screen.findByText(
    `TrueBeta opens this link until ${day}. Anyone who has it can see the routine, and once added it stays theirs.`,
  )

async function openCard() {
  const { exercise, routine } = await aRoutine()
  const app = renderApp(`/routines/${routine.id}`)
  await app.user.click(await shareButton())
  return { ...app, exercise, routine }
}

/** Taps "Copy link" and gives what is in the link that was copied. */
async function copied(user: ReturnType<typeof renderApp>['user']) {
  await user.click(screen.getByRole('button', { name: 'Copy link' }))
  await screen.findByRole('button', { name: 'Copied' })
  const url = await navigator.clipboard.readText()
  expect(url.startsWith(`${window.location.origin}/shared#`)).toBe(true)
  const read = await readShareLink(url.slice(url.indexOf('#') + 1))
  if (!('shared' in read)) throw new Error(read.problem)
  return read.shared
}

const atNoon = (year: number, month: number, day: number) => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(year, month, day, 12))
}

describe('Sharing from the Routine editor', () => {
  it('is offered for a saved Routine only, and not on Home', async () => {
    const { routine } = await aRoutine()

    const home = renderApp('/')
    await screen.findByRole('link', { name: /Pull day/ })
    expect(screen.queryByRole('button', { name: /Share/ })).toBeNull()
    home.unmount()

    const fresh = renderApp('/routines/new')
    await screen.findByRole('heading', { name: 'New routine' })
    expect(screen.queryByRole('button', { name: /Share/ })).toBeNull()
    fresh.unmount()

    renderApp(`/routines/${routine.id}`)
    expect((await shareButton()).getAttribute('aria-expanded')).toBe('false')
    expect(card()).toBeNull()
  })

  it('unfolds a card that says what goes along, with 7 days chosen', async () => {
    atNoon(2026, 11, 30)

    await openCard()

    expect((await shareButton()).getAttribute('aria-expanded')).toBe('true')
    const inCard = within(card()!)
    expect(
      inCard.getByText(
        'Exercises, sets, weights and ladders go along. Your results and notes do not.',
      ),
    ).toBeDefined()
    expect(inCard.getByRole('group', { name: 'The link works for' })).toBeDefined()
    expect(inCard.getByRole<HTMLInputElement>('radio', { name: '7 days' }).checked).toBe(true)
    expect(await until('6 Jan 2027')).toBeDefined()
  })

  it('copies the link of the chosen days, and says so', async () => {
    atNoon(2026, 11, 30)
    const { user } = await openCard()
    await until('6 Jan 2027')

    expect((await copied(user)).name).toBe('Pull day')
    expect(screen.getByRole('status').textContent).toBe('Link copied')

    await user.click(screen.getByRole('radio', { name: '1 day' }))
    expect(await until('31 Dec 2026')).toBeDefined()
    // Another link, which is not copied yet.
    expect(await screen.findByRole('button', { name: 'Copy link' })).toBeDefined()
    expect(screen.getByRole('status').textContent).toBe('')
    await copied(user)
    vi.setSystemTime(new Date(2027, 0, 1))
    const url = await navigator.clipboard.readText()
    expect(await readShareLink(url.slice(url.indexOf('#') + 1))).toEqual({ problem: 'expired' })

    vi.setSystemTime(new Date(2026, 11, 30, 12))
    await user.click(screen.getByRole('radio', { name: '30 days' }))
    expect(await until('29 Jan 2027')).toBeDefined()
  })

  it('makes the link anew when one of its Exercises changes', async () => {
    const { user, exercise } = await openCard()
    await copied(user)

    await act(() => renameExercise(exercise.id, 'Chin-up'))

    await screen.findByRole('button', { name: 'Copy link' })
    expect((await copied(user)).exercises[0]!.name).toBe('Chin-up')
  })

  it('makes the link anew when the day has changed', async () => {
    atNoon(2026, 11, 30)
    await openCard()
    await until('6 Jan 2027')

    vi.setSystemTime(new Date(2026, 11, 31, 0, 1))

    expect(await until('7 Jan 2027')).toBeDefined()
  })

  it('says when copying fails', async () => {
    const { user } = await openCard()
    await screen.findByText(/TrueBeta opens this link/)
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('refused'))

    await user.click(screen.getByRole('button', { name: 'Copy link' }))

    expect((await screen.findByRole('alert')).textContent).toBe(
      'The link was not copied. Try again.',
    )
    expect(screen.queryByRole('button', { name: 'Copied' })).toBeNull()
  })

  it('closes with the button and with Escape, and the focus is then on the button', async () => {
    const { user } = await openCard()
    const button = await shareButton()

    await user.click(screen.getByRole('radio', { name: '1 day' }))
    await user.keyboard('{Escape}')
    await waitFor(() => expect(card()).toBeNull())
    expect(document.activeElement).toBe(button)
    expect(button.getAttribute('aria-expanded')).toBe('false')

    await user.click(button)
    button.blur()
    await user.click(button)
    expect(card()).toBeNull()
    expect(document.activeElement).toBe(button)

    await user.click(button)
    await user.keyboard('{Escape}')
    expect(card()).toBeNull()
    expect(document.activeElement).toBe(button)
  })
})

/** A share menu that the browser of the test does not have by itself. */
function fakeShareMenu(share = vi.fn<(data: ShareData) => Promise<void>>(() => Promise.resolve())) {
  Object.defineProperty(navigator, 'share', { value: share, configurable: true })
  return share
}

const shareLink = () => screen.getByRole('button', { name: 'Share link' })

describe('Sharing with the share menu', () => {
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'share')
  })

  it('is not offered where the browser has none', async () => {
    await openCard()
    await screen.findByText(/TrueBeta opens this link/)

    expect(screen.queryByRole('button', { name: 'Share link' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Copy link' })).toBeDefined()
  })

  it('gets only the link, as text', async () => {
    const share = fakeShareMenu()
    const { user } = await openCard()
    await screen.findByText(/TrueBeta opens this link/)

    await user.click(shareLink())

    await copied(user)
    const link = await navigator.clipboard.readText()
    expect(share.mock.calls).toEqual([[{ text: link }]])
  })

  it('does nothing when it is cancelled', async () => {
    const share = fakeShareMenu(
      vi.fn(() => Promise.reject(new DOMException('cancelled', 'AbortError'))),
    )
    const { user } = await openCard()
    await screen.findByText(/TrueBeta opens this link/)

    await user.click(shareLink())

    expect(share).toHaveBeenCalledOnce()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByRole('button', { name: 'Copy link' })).toBeDefined()
  })

  it('says when sharing fails, and copying still works', async () => {
    fakeShareMenu(vi.fn(() => Promise.reject(new DOMException('no', 'NotAllowedError'))))
    const { user } = await openCard()
    await screen.findByText(/TrueBeta opens this link/)

    await user.click(shareLink())

    expect((await screen.findByRole('alert')).textContent).toBe(
      'The link was not shared. Try again.',
    )
    expect((await copied(user)).name).toBe('Pull day')
    expect(screen.queryByRole('alert')).toBeNull()
  })
})

const sentence = 'You changed this routine. Save it first, so that the link holds what you see.'
const saveAndGoOn = () => screen.getByRole('button', { name: 'Save and go on' })

/** The card holds the sentence and "Save and go on", and nothing of the choices. */
function expectUnsaved() {
  const inCard = within(card()!)
  expect(inCard.getByText(sentence)).toBeDefined()
  expect(inCard.getAllByRole('button')).toEqual([saveAndGoOn()])
  expect(inCard.queryByRole('radio')).toBeNull()
  expect(inCard.queryByText(/TrueBeta opens this link/)).toBeNull()
}

function expectChoices() {
  expect(screen.queryByText(sentence)).toBeNull()
  expect(screen.getByRole('button', { name: 'Copy link' })).toBeDefined()
}

describe('Sharing with unsaved changes', () => {
  it('asks to save first, until the change is taken back', async () => {
    const { user } = await openCard()

    await user.type(screen.getByRole('textbox', { name: 'Name' }), '!')
    expectUnsaved()

    await user.keyboard('{Backspace}')
    expectChoices()
  })

  it('saves, stays in the editor and brings the choices back', async () => {
    const { user } = await openCard()
    await user.click(screen.getByRole('radio', { name: '30 days' }))
    await user.type(screen.getByRole('textbox', { name: 'Name' }), ' two ')

    await user.click(saveAndGoOn())

    await screen.findByRole('button', { name: 'Copy link' })
    expect(screen.getByRole('heading', { level: 1, name: 'Edit routine' })).toBeDefined()
    expect(screen.getByRole<HTMLInputElement>('radio', { name: '30 days' }).checked).toBe(true)
    await waitFor(() => expect(document.activeElement).toBe(card()))
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Copy link' }).ariaDisabled).toBe('false'),
    )
    expect((await copied(user)).name).toBe('Pull day two')
  })

  it('refuses a missing name, as "Save routine" does', async () => {
    const { user } = await openCard()
    await user.clear(screen.getByRole('textbox', { name: 'Name' }))

    await user.click(saveAndGoOn())

    expect(screen.getByRole('alert').textContent).toBe('Give the routine a name.')
    expectUnsaved()
    // Nothing was saved, so typing the name back takes no focus away.
    const name = screen.getByRole('textbox', { name: 'Name' })
    await user.type(name, 'Pull day')
    expectChoices()
    expect(document.activeElement).toBe(name)
  })

  it('brings the choices back after saving a planned Added weight', async () => {
    const { user } = await openCard()
    await user.click(screen.getByRole('button', { name: /^Pull-up/ }))
    await user.type(screen.getByRole('textbox', { name: 'Added weight from' }), '10')
    await user.click(screen.getByRole('button', { name: 'Done' }))

    await user.click(saveAndGoOn())

    await screen.findByRole('button', { name: 'Copy link' })
    expectChoices()
  })

  it('takes a changed Prescription as a change, and taking it back too', async () => {
    const { user } = await openCard()

    await user.click(screen.getByRole('button', { name: /^Pull-up/ }))
    await user.click(screen.getByRole('button', { name: 'Increase sets to' }))
    await user.click(screen.getByRole('button', { name: 'Done' }))
    expectUnsaved()

    await user.click(screen.getByRole('button', { name: /^Pull-up/ }))
    await user.click(screen.getByRole('button', { name: 'Decrease sets to' }))
    await user.click(screen.getByRole('button', { name: 'Done' }))
    expectChoices()
  })

  /** On desktop, where the first Prescription is open in the panel without being chosen. */
  async function openCardBesidePanel() {
    const exercise = await createExercise({ name: 'Pull-up', measureType: 'reps' })
    const full: Prescription = {
      // Not in the order in which the panel writes them.
      tempo: '3010',
      rest: { max: 90, min: 60 },
      addedWeight: { min: 2.5, max: 5 },
      amount: { min: 5, max: 5 },
      sets: { min: 3, max: 3 },
      exerciseId: exercise.id,
      id: 'p',
    }
    const routine = await createRoutine({
      name: 'Pull day',
      icon: 'power',
      colour: 2,
      prescriptions: [full],
    })
    const app = renderApp(`/routines/${routine.id}`, { desktop: true })
    await app.user.click(await shareButton())
    await screen.findByRole('heading', { level: 2, name: 'Pull-up' })
    return app
  }

  it('does not count what the panel shows by itself', async () => {
    const { user } = await openCardBesidePanel()
    expectChoices()

    await user.click(screen.getByRole('button', { name: 'Increase sets to' }))
    expectUnsaved()
    await user.click(screen.getByRole('button', { name: 'Decrease sets to' }))
    expectChoices()
  })

  it('does not count steps that the panel writes anew after a change of the ladder', async () => {
    const exercise = await createExercise({ name: 'Front lever', measureType: 'seconds' })
    await addStep(exercise.id, 'Tuck')
    await addStep(exercise.id, 'Full')
    const [tuck, full] = (await db.exercises.get(exercise.id))!.ladder!
    const planned = { sets: { min: 3, max: 3 }, amount: { min: 10, max: 10 } }
    const routine = await createRoutine({
      name: 'Levers',
      icon: 'power',
      colour: 2,
      prescriptions: [
        // In the order the ladder had before, and with a step that is no longer on it.
        { ...planned, id: 'a', exerciseId: exercise.id, step: { from: full!.id, to: tuck!.id } },
        { ...planned, id: 'b', exerciseId: exercise.id, step: { from: 'gone', to: full!.id } },
      ],
    })
    const { user } = renderApp(`/routines/${routine.id}`, { desktop: true })
    await user.click(await shareButton())
    await screen.findByRole('heading', { level: 2, name: 'Front lever' })
    expectChoices()

    await user.click(
      within(screen.getByRole('list', { name: 'Exercises' })).getAllByRole('button', {
        name: /^Front lever/,
      })[1]!,
    )
    expectChoices()
  })

  it('counts and refuses what the panel cannot store', async () => {
    const { user } = await openCardBesidePanel()
    const panel = () => screen.getByRole('region', { name: 'Editing' })

    await user.click(screen.getByRole('button', { name: 'Increase sets from' }))
    expectUnsaved()
    await user.click(saveAndGoOn())
    expectUnsaved()
    expect(document.activeElement).toBe(panel())
    expect(within(panel()).getByRole('alert').textContent).toMatch(/sets range/)

    await user.click(screen.getByRole('button', { name: 'Decrease sets from' }))
    expectChoices()

    await user.clear(within(panel()).getByRole('textbox', { name: 'Exercise name' }))
    expectUnsaved()
    await user.click(saveAndGoOn())
    expectUnsaved()
    expect(document.activeElement).toBe(panel())
  })
})

describe('A Routine that cannot be shared', () => {
  it('says that it has no Exercises, and nothing else', async () => {
    const routine = await createRoutine({
      name: 'Empty',
      icon: 'power',
      colour: 2,
      prescriptions: [],
    })
    const { user } = renderApp(`/routines/${routine.id}`)
    await user.click(await shareButton())

    const inCard = within(card()!)
    expect(inCard.getByText('This routine has no exercises yet. Add one first.')).toBeDefined()
    expect(inCard.queryByRole('button')).toBeNull()
    expect(inCard.queryByRole('radio')).toBeNull()
  })

  const tooBig = 'This routine is too big for a link. Shorter names or fewer exercises make it fit.'

  /** Characters that hardly compress, the same on every run. */
  function noise(length: number) {
    let seed = 1
    return Array.from({ length }, () => {
      seed = (seed * 48271) % 2147483647
      return String.fromCharCode(33 + (seed % 90))
    }).join('')
  }

  /** The longest Exercise name whose link still fits, and the length of that link. */
  async function longestThatFits() {
    const address = `${window.location.origin}/shared`
    const { exercise, routine } = await aRoutine()
    const lengthWith = async (name: number) => {
      const long = { ...exercise, name: noise(name) }
      return (await makeShareLink(address, routine, [long], 7, new Date())).url.length
    }
    let [fits, over] = [1, 6000]
    while (over - fits > 1) {
      const half = Math.floor((fits + over) / 2)
      if ((await lengthWith(half)) <= 4096) fits = half
      else over = half
    }
    expect(await lengthWith(fits)).toBeGreaterThan(4090)
    expect(await lengthWith(over)).toBeGreaterThan(4096)
    return { exercise, routine, fits, over }
  }

  it('shares a link of just under 4,096 characters, and says when it is just over', async () => {
    atNoon(2026, 11, 30)
    const { exercise, routine, fits, over } = await longestThatFits()
    await renameExercise(exercise.id, noise(fits))
    const { user } = renderApp(`/routines/${routine.id}`)
    await user.click(await shareButton())
    await until('6 Jan 2027')
    await copied(user)

    await act(() => renameExercise(exercise.id, noise(over)))

    await screen.findByText(tooBig)
    const inCard = within(card()!)
    expect(inCard.queryByRole('button')).toBeNull()
    expect(inCard.queryByRole('radio')).toBeNull()
    expect(inCard.queryByText(/TrueBeta opens this link/)).toBeNull()
  })
})
