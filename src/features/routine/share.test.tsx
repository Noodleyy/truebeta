import { act, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { createExercise, renameExercise } from '../../data/exercises.ts'
import { createRoutine } from '../../data/routines.ts'
import { readShareLink } from '../../data/shareLink.ts'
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
