import { screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderApp } from '../../test/renderApp.tsx'
import { addNewExercise, saveRoutine, startRoutine } from '../../test/routineSteps.ts'

const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const click = async (user: UserEvent, name: string | RegExp) =>
  user.click(await screen.findByRole('button', { name }))
const follow = async (user: UserEvent, name: string | RegExp) =>
  user.click(await screen.findByRole('link', { name }))
const button = (name: string) => screen.findByRole('button', { name })

/** Starts a Session of one Exercise, Pull-up, with three Sets of 5 reps. */
async function start(user: UserEvent) {
  await startRoutine(user, 'Pull')
  await addNewExercise(user, 'Pull-up', 'Reps')
  await saveRoutine(user)
  await click(user, 'Start Pull')
  await heading('Pull-up')
}

async function setRpe(user: UserEvent, from: string, rpe: number) {
  await click(user, `RPE, ${from}`)
  const sheet = screen.getByRole('dialog', { name: 'RPE' })
  await user.click(within(sheet).getByRole('button', { name: String(rpe) }))
  await button(`RPE, ${rpe}`)
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
}

async function logFirstSet(user: UserEvent) {
  await click(user, 'Log set')
  await button('Set 1, 5 reps')
}

/** From the log screen to the summary. */
async function finishEarly(user: UserEvent) {
  await click(user, 'All exercises')
  await follow(user, 'Finish')
  await heading('Pull')
}

/** The next day, so that the Session before is last time. */
async function startNextDay(user: UserEvent) {
  await follow(user, 'Done')
  vi.setSystemTime(new Date(2026, 2, 6, 12))
  await click(user, 'Start Pull')
  await heading('Pull-up')
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 2, 5, 12))
})

afterEach(() => {
  vi.useRealTimers()
})

describe('noting the RPE of a Session exercise', () => {
  it('offers the whole numbers from 1 to 10, and closes on the one chosen', async () => {
    const { user } = renderApp('/')
    await start(user)

    await click(user, 'RPE, none')
    const sheet = screen.getByRole('dialog', { name: 'RPE' })
    const choices = within(within(sheet).getByRole('group', { name: 'RPE' })).getAllByRole('button')
    expect(choices.map((each) => each.textContent)).toEqual([
      '1',
      '2',
      '3',
      '4',
      '5',
      '6',
      '7',
      '8',
      '9',
      '10',
    ])
    expect(within(sheet).queryByRole('button', { name: 'Clear RPE' })).toBeNull()
    await user.click(within(sheet).getByRole('button', { name: '7' }))

    await button('RPE, 7')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('can be changed and cleared again', async () => {
    const { user } = renderApp('/')
    await start(user)
    await setRpe(user, 'none', 7)

    await setRpe(user, '7', 10)
    await click(user, 'RPE, 10')
    expect(screen.getByRole('button', { name: '10' }).getAttribute('aria-pressed')).toBe('true')
    await click(user, 'Clear RPE')

    await button('RPE, none')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('shows in the summary, and can be changed in a past Session', async () => {
    const { user } = renderApp('/')
    await start(user)
    await logFirstSet(user)
    await setRpe(user, 'none', 7)
    await finishEarly(user)
    expect(screen.getByText('5 reps · RPE 7')).toBeDefined()

    await follow(user, 'Done')
    await follow(user, 'History')
    await follow(user, /Pull/)
    expect(await screen.findByText('5 reps · RPE 7')).toBeDefined()
    await follow(user, /^Pull-up/)
    await setRpe(user, '7', 9)
    await follow(user, 'Back')

    expect(await screen.findByText('5 reps · RPE 9')).toBeDefined()
  })

  it('shows beside last time’s value', async () => {
    const { user } = renderApp('/')
    await start(user)
    await logFirstSet(user)
    await setRpe(user, 'none', 7)
    await finishEarly(user)

    await startNextDay(user)

    expect(await screen.findByText('Last time: 5 reps · RPE 7')).toBeDefined()
    // Last time's, not this Session's.
    expect(screen.getByRole('button', { name: 'RPE, none' })).toBeDefined()
  })

  it('adds nothing to last time without one', async () => {
    const { user } = renderApp('/')
    await start(user)
    await logFirstSet(user)
    await finishEarly(user)

    await startNextDay(user)

    expect(await screen.findByText('Last time: 5 reps')).toBeDefined()
  })

  // A proposal in the spec (truebeta-archive#101): without a logged Set or a note the Session is still discarded.
  it('does not keep a Session by itself', async () => {
    const { user } = renderApp('/')
    await start(user)
    await setRpe(user, 'none', 7)
    await finishEarly(user)

    await follow(user, 'Done')
    await follow(user, 'History')
    await heading('History')

    await waitFor(() => expect(screen.queryByRole('link', { name: /Pull/ })).toBeNull())
  })
})
