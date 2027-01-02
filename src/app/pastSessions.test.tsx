import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { App } from './App.tsx'
// eslint-disable-next-line no-restricted-imports -- for data that no screen can make, see the last test
import { db } from '../data/db.ts'
import { renderApp } from '../test/renderApp.tsx'
import { addNewExercise, saveRoutine, startRoutine } from '../test/routineSteps.ts'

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

  it('reads where to carry on from the Sets after a reload, once the athlete has moved', async () => {
    const { user } = renderApp('/')
    await logSession(user, 'Pull', 2)
    await openFromHistory(user, 'Pull')
    await user.click((await list('Not logged')).getByRole('link', { name: 'Pull plank' }))
    await heading('Pull plank')
    await user.click(screen.getByRole('button', { name: 'All exercises' }))
    await user.click((await list('In this session')).getByRole('button', { name: /^Pull pull-up/ }))
    await heading('Pull pull-up')
    await user.click(screen.getByRole('button', { name: 'Set 1, 5 reps' }))

    const path = window.location.pathname
    cleanup()
    // Not renderApp: a reload keeps the history state, which that one clears.
    render(<App />)

    // Its first empty Set, not the Exercise that the summary opened.
    await heading('Pull pull-up')
    expect((await screen.findByRole('link', { name: 'Back' })).getAttribute('href')).toBe(
      path + '/summary',
    )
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
  await list('Sessions')
  return sessionRows()
}

const sessionRows = () =>
  within(screen.getByRole('list', { name: 'Sessions' }))
    .getAllByRole('link')
    .map((link) => link.textContent)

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

    await follow(user, 'History')
    await heading('History')
    // The list is on screen before the new date is stored.
    await waitFor(() =>
      expect(sessionRows()).toEqual(['PullWed, 4 Mar 2026', 'CoreTue, 3 Mar 2026']),
    )
    await follow(user, /Pull/)
    expect((await screen.findByLabelText<HTMLInputElement>('Date and time')).value).toBe(
      '2026-03-04T18:30',
    )
  })

  it('is not stored while the year is only partly typed', async () => {
    const { user } = renderApp('/')
    await logSession(user, 'Pull', 2)
    await openFromHistory(user, 'Pull')

    const start = await screen.findByLabelText('Date and time')
    fireEvent.change(start, { target: { value: '0002-03-04T10:00' } })

    expect(await history(user)).toEqual(['PullMon, 2 Mar 2026'])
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

const undoHasFocus = () =>
  waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Undo' })))

describe('deleting a Session', () => {
  it('asks nothing, takes it out of the app, and can be undone', async () => {
    const { user } = renderApp('/')
    await logSession(user, 'Pull', 2)
    await openFromHistory(user, 'Pull')

    await click(user, 'Delete session')

    await heading('History')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect((await screen.findByRole('status')).textContent).toBe('Pull deleted')
    await undoHasFocus()
    expect(screen.getByRole('button', { name: 'Undo', description: 'Pull deleted' })).toBeDefined()
    await waitFor(() => expect(screen.queryByRole('list', { name: 'Sessions' })).toBeNull())
    await follow(user, 'Home')
    await heading('Home')
    // The Routine list shows that the data has arrived.
    await screen.findByRole('link', { name: 'Pull' })
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Continue' })).toBeNull())
    await follow(user, 'Progress')
    await heading('Progress')
    await waitFor(() => expect(screen.queryByRole('link', { name: /Pull pull-up/ })).toBeNull())
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull())
  })

  it('brings it back with the keyboard, and moves to it', async () => {
    const { user } = renderApp('/')
    await logSession(user, 'Pull', 2)
    await openFromHistory(user, 'Pull')
    await click(user, 'Delete session')
    await undoHasFocus()

    await user.keyboard('{Enter}')

    const restored = await screen.findByRole('link', { name: /Pull/ })
    await waitFor(() => expect(document.activeElement).toBe(restored))
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull())
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe(''))
  })
})

describe('a past Session whose Routine', () => {
  it('has changed still shows what was done, under the new name', async () => {
    const { user } = renderApp('/')
    await logSession(user, 'Pull', 2)
    await follow(user, /^Pull/)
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
