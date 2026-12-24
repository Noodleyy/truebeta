import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
// eslint-disable-next-line no-restricted-imports -- for data that no screen can make, see the last test
import { db } from './data/db.ts'
import { renderApp } from './test/renderApp.tsx'
import { addNewExercise, saveRoutine, startRoutine } from './test/routineSteps.ts'

const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const click = (user: UserEvent, name: string | RegExp) =>
  user.click(screen.getByRole('button', { name }))
const follow = async (user: UserEvent, name: string | RegExp) =>
  user.click(await screen.findByRole('link', { name }))

/**
 * Logs one Set of Pull-up on the given day of March, in a Session of a Routine with Pull-up and
 * Plank, and goes Home.
 */
async function logSession(user: UserEvent, routine: string, day: number) {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 2, day, 10))
  await startRoutine(user, routine)
  await addNewExercise(user, `${routine} pull-up`, 'Reps')
  await addNewExercise(user, `${routine} plank`, 'Seconds')
  await saveRoutine(user)
  await user.click(await screen.findByRole('button', { name: `Start ${routine}` }))
  await heading(`${routine} pull-up`)
  await click(user, 'Log set')
  await screen.findByRole('button', { name: 'Set 1, 5 reps' })
  await follow(user, 'Back')
  await heading('Home')
}

async function openFromHistory(user: UserEvent, routine: string) {
  await follow(user, 'History')
  await follow(user, new RegExp(routine))
  await heading(routine)
}

const list = async (name: string) => within(await screen.findByRole('list', { name }))

describe('correcting a past Session', () => {
  it('edits any of its Exercises from the summary, also one with nothing logged', async () => {
    const { user } = renderApp('/')
    await logSession(user, 'Pull', 2)
    await openFromHistory(user, 'Pull')

    await user.click((await list('Logged')).getByRole('link', { name: /Pull pull-up/ }))
    await heading('Pull pull-up')
    await click(user, 'Set 1, 5 reps')
    await user.clear(screen.getByRole('textbox', { name: 'Reps' }))
    await user.type(screen.getByRole('textbox', { name: 'Reps' }), '8')
    await click(user, 'Log set')
    await screen.findByRole('button', { name: 'Set 1, 8 reps' })
    await follow(user, 'Back')

    await heading('Pull')
    expect(await screen.findByText('8 reps')).toBeDefined()
    await user.click((await list('Not logged')).getByRole('link', { name: 'Pull plank' }))
    await heading('Pull plank')
  })

  it('can add an Exercise to a Session that holds only a note', async () => {
    const { user } = renderApp('/')
    await user.click(await screen.findByRole('button', { name: 'Start empty session' }))
    await user.click(await screen.findByRole('button', { name: 'Close' }))
    await follow(user, 'Finish')
    await user.type(await screen.findByRole('textbox', { name: 'Note' }), 'Climbed outside')

    await follow(user, 'Edit session')

    expect(await screen.findByRole('dialog', { name: 'Add exercise' })).toBeDefined()
  })
})

/** The names in History, from the top. */
async function history(user: UserEvent) {
  await follow(user, 'History')
  await heading('History')
  return (await list('Sessions')).getAllByRole('link').map((link) => link.textContent)
}

describe('when a past Session took place', () => {
  it('can be changed, and History reorders accordingly', async () => {
    const { user } = renderApp('/')
    await logSession(user, 'Pull', 2)
    await logSession(user, 'Core', 3)
    expect(await history(user)).toEqual(['CoreTue, 3 Mar 2026', 'PullMon, 2 Mar 2026'])
    await follow(user, /Pull/)

    const start = await screen.findByLabelText<HTMLInputElement>('Date and time')
    expect(start.value).toBe('2026-03-02T10:00')
    fireEvent.change(start, { target: { value: '2026-03-04T18:30' } })

    expect(await history(user)).toEqual(['PullWed, 4 Mar 2026', 'CoreTue, 3 Mar 2026'])
    await follow(user, /Pull/)
    expect((await screen.findByLabelText<HTMLInputElement>('Date and time')).value).toBe(
      '2026-03-04T18:30',
    )
  })

  it('stays as it was while the field is incomplete', async () => {
    const { user } = renderApp('/')
    await logSession(user, 'Pull', 2)
    await openFromHistory(user, 'Pull')

    const start = await screen.findByLabelText('Date and time')
    fireEvent.change(start, { target: { value: '' } })

    expect(await history(user)).toEqual(['PullMon, 2 Mar 2026'])
  })
})

const focused = () => document.activeElement?.getAttribute('aria-label')

describe('deleting a Session', () => {
  it('asks nothing, takes it out of the app, and can be undone', async () => {
    const { user } = renderApp('/')
    await logSession(user, 'Pull', 2)
    await openFromHistory(user, 'Pull')

    await click(user, 'Delete session')

    await heading('History')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect((await screen.findByRole('status')).textContent).toBe('Pull deleted')
    await waitFor(() => expect(focused()).toBe('Undo'))
    const undo = screen.getByRole('button', { name: 'Undo', description: 'Pull deleted' })
    expect(screen.queryByRole('list', { name: 'Sessions' })).toBeNull()
    await follow(user, 'Home')
    await heading('Home')
    expect(screen.queryByRole('link', { name: 'Continue' })).toBeNull()
    await follow(user, 'Progress')
    await heading('Progress')
    expect(screen.queryByRole('link', { name: /Pull pull-up/ })).toBeNull()
    expect(undo.isConnected).toBe(false)
  })

  it('brings it back with the keyboard, and moves to it', async () => {
    const { user } = renderApp('/')
    await logSession(user, 'Pull', 2)
    await openFromHistory(user, 'Pull')
    await click(user, 'Delete session')
    await waitFor(() => expect(focused()).toBe('Undo'))

    await user.keyboard('{Enter}')

    const restored = await screen.findByRole('link', { name: /Pull/ })
    await waitFor(() => expect(document.activeElement).toBe(restored))
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull()
    expect(screen.getByRole('status').textContent).toBe('')
  })
})

describe('a past Session whose Routine', () => {
  it('has changed still shows what was done, under the new name', async () => {
    const { user } = renderApp('/')
    await logSession(user, 'Pull', 2)
    await follow(user, 'Pull')
    await user.clear(await screen.findByRole('textbox', { name: 'Name' }))
    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Back day')
    await saveRoutine(user)
    await heading('Home')

    await openFromHistory(user, 'Back day')

    expect((await list('Logged')).getByRole('link', { name: /Pull pull-up.*5 reps/ })).toBeDefined()
  })

  it('can no longer be found still shows and can be corrected', async () => {
    const { user } = renderApp('/')
    await logSession(user, 'Pull', 2)
    // No screen can lose a Routine that was used: only data from elsewhere can lack it.
    await db.routines.clear()

    await openFromHistory(user, 'Session')

    await user.click((await list('Logged')).getByRole('link', { name: /Pull pull-up.*5 reps/ }))
    await heading('Pull pull-up')
    expect(await screen.findByText('3 × 5')).toBeDefined()
  })
})
