import { screen } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { renderApp } from '../../test/renderApp.tsx'
import { addNewExercise, saveRoutine, startRoutine } from '../../test/routineSteps.ts'

const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const click = async (user: UserEvent, name: string) =>
  user.click(await screen.findByRole('button', { name }))
const follow = async (user: UserEvent, name: string | RegExp) =>
  user.click(await screen.findByRole('link', { name }))

/** Decoration, hidden from a screen reader: there is no role or name to find it by. */
const holds = () => screen.queryByTestId('falling-holds')

/** Starts a Session of one Exercise with three Sets of 5 reps. */
async function start(user: UserEvent) {
  await startRoutine(user, 'Pull')
  await addNewExercise(user, 'Pull-up', 'Reps')
  await saveRoutine(user)
  await click(user, 'Start Pull')
  await heading('Pull-up')
}

async function logSet(user: UserEvent, set: number) {
  await click(user, 'Log set')
  await screen.findByRole('button', { name: `Set ${set}, 5 reps` })
}

/** Logs all three Sets: the last one goes on to the summary. */
async function finish(user: UserEvent) {
  await logSet(user, 1)
  await logSet(user, 2)
  await click(user, 'Log set')
  await heading('Pull')
}

async function finishEarly(user: UserEvent) {
  await click(user, 'All exercises')
  await follow(user, 'Finish')
  await heading('Pull')
}

describe('finishing a Session', () => {
  it('drops climbing holds over the summary, hidden from a screen reader', async () => {
    const { user } = renderApp('/')
    await start(user)

    await finish(user)

    expect(holds()?.getAttribute('aria-hidden')).toBe('true')
    expect(holds()?.children.length).toBeGreaterThan(0)
  })

  it('also does so when the athlete finishes early', async () => {
    const { user } = renderApp('/')
    await start(user)
    await logSet(user, 1)

    await finishEarly(user)

    expect(holds()).not.toBeNull()
  })

  it('has nothing to celebrate without a logged Set', async () => {
    const { user } = renderApp('/')
    await start(user)

    await finishEarly(user)

    expect(holds()).toBeNull()
  })

  it('does not happen again on the way back to the summary', async () => {
    const { user } = renderApp('/')
    await start(user)
    await finish(user)
    await follow(user, 'Done')
    await heading('Home')

    window.history.back()
    await heading('Pull')

    expect(holds()).toBeNull()
  })

  it('does not happen when a Session is opened from History or corrected', async () => {
    const { user } = renderApp('/')
    await start(user)
    await logSet(user, 1)
    await follow(user, 'Back')
    await heading('Home')
    await follow(user, 'History')
    await follow(user, /Pull/)
    await heading('Pull')
    expect(holds()).toBeNull()

    await follow(user, /Pull-up/)
    await heading('Pull-up')
    await logSet(user, 2)
    await click(user, 'Log set')
    await heading('Pull')
    expect(holds()).toBeNull()

    await follow(user, /Pull-up/)
    await heading('Pull-up')
    await finishEarly(user)
    expect(holds()).toBeNull()
  })
})
