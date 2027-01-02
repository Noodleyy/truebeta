// An athlete who moves on before a write has ended stays where they went (#189).
import { act, screen } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
// eslint-disable-next-line no-restricted-imports -- to tell whether a write is part of a transaction
import Dexie from 'dexie'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { day, measure } from '../test/pancake.ts'
import { renderApp } from '../test/renderApp.tsx'
import { addNewExercise, saveRoutine, startRoutine } from '../test/routineSteps.ts'

/** Holds back what the app does after a write, which itself goes through. */
const slow = vi.hoisted(() => ({ until: undefined as Promise<void> | undefined }))

vi.mock('../data/storage.ts', async (original) => {
  const actual = await original<typeof import('../data/storage.ts')>()
  return {
    ...actual,
    write: async <T,>(operation: () => PromiseLike<T>) => {
      const result = await actual.write(operation)
      // Not inside a transaction, which would close while it waits.
      if (slow.until && !Dexie.currentTransaction) await slow.until
      return result
    },
  }
})

afterEach(() => {
  slow.until = undefined
})

/** From now on writes end only when the returned function is called. */
function holdWrites() {
  let release!: () => void
  slow.until = new Promise((resolve) => (release = resolve))
  return () =>
    act(async () => {
      slow.until = undefined
      release()
      // What follows the write has had its turn.
      await new Promise((resolve) => setTimeout(resolve, 50))
    })
}

const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const click = async (user: UserEvent, name: string) =>
  user.click(await screen.findByRole('button', { name }))
const follow = async (user: UserEvent, name: string | RegExp) =>
  user.click(await screen.findByRole('link', { name }))
const path = () => window.location.pathname

/** "Pull day" with one Exercise of three Sets, on Home. */
async function pullDay() {
  const app = renderApp('/', { desktop: true })
  await startRoutine(app.user, 'Pull day')
  await addNewExercise(app.user, 'Pull-up', 'Reps')
  await saveRoutine(app.user)
  await heading('Home')
  return app
}

/** A Session of it with all but the last Set logged. */
async function atTheLastSet() {
  const app = await pullDay()
  await click(app.user, 'Start Pull day')
  for (const set of [1, 2]) {
    await click(app.user, 'Log set')
    await screen.findByRole('button', { name: `Set ${set}, 5 reps` })
    await vi.waitFor(() =>
      expect(
        screen.getByRole('button', { name: `Set ${set + 1}, empty` }).getAttribute('aria-current'),
      ).toBe('true'),
    )
  }
  return app
}

describe('moving on before a write has ended', () => {
  it('is not taken back by the last Set, which leads to the summary', async () => {
    const { user } = await atTheLastSet()
    const release = holdWrites()

    await click(user, 'Log set')
    await follow(user, 'Home')
    await heading('Home')
    await release()

    expect(path()).toBe('/')
  })

  it('is not taken back to the next Set, after choosing another one', async () => {
    const { user } = await pullDay()
    await click(user, 'Start Pull day')
    await screen.findByRole('button', { name: 'Set 1, empty' })
    const release = holdWrites()

    await click(user, 'Log set')
    await click(user, 'Set 3, empty')
    await release()

    const third = screen.getByRole('button', { name: 'Set 3, empty' })
    expect(third.getAttribute('aria-current')).toBe('true')
  })

  it('is not taken back by Undo of a deleted Session', async () => {
    const { user } = await atTheLastSet()
    await click(user, 'Log set')
    await click(user, 'Delete session')
    await screen.findByRole('button', { name: 'Undo' })
    const release = holdWrites()

    await click(user, 'Undo')
    await follow(user, 'Home')
    await heading('Home')
    await release()

    expect(path()).toBe('/')
  })

  it('is not taken back by deleting a Session', async () => {
    const { user } = await atTheLastSet()
    await click(user, 'Log set')
    await screen.findByRole('button', { name: 'Delete session' })
    const release = holdWrites()

    await click(user, 'Delete session')
    await follow(user, 'Settings')
    await heading('Settings')
    await release()

    expect(path()).toBe('/settings')
  })

  it('is not taken back by starting a Routine', async () => {
    const { user } = await pullDay()
    const release = holdWrites()

    await click(user, 'Start Pull day')
    await follow(user, 'Settings')
    await heading('Settings')
    await release()

    expect(path()).toBe('/settings')
  })

  it('is not taken back by saving a Routine', async () => {
    const { user } = await pullDay()
    await follow(user, 'Pull day')
    await heading('Edit routine')
    const release = holdWrites()

    await saveRoutine(user)
    await follow(user, 'Settings')
    await heading('Settings')
    await release()

    expect(path()).toBe('/settings')
  })

  it('is not taken back by putting a Routine away', async () => {
    const { user } = await pullDay()
    await follow(user, 'Pull day')
    await heading('Edit routine')
    const release = holdWrites()

    await click(user, 'Delete routine')
    await follow(user, 'Settings')
    await heading('Settings')
    await release()

    expect(path()).toBe('/settings')
  })

  it('is not taken back by saving a measurement', async () => {
    const { user } = renderApp('/pancake/measure', { desktop: true })
    await user.type(await screen.findByRole('textbox', { name: /angle/i }), '120')
    const release = holdWrites()

    await click(user, 'Save')
    await follow(user, 'Settings')
    await heading('Settings')
    await release()

    expect(path()).toBe('/settings')
  })

  it('is not taken back by deleting a measurement', async () => {
    const { id } = await measure(day(3, 1), 120)
    const { user } = renderApp(`/pancake/measurements/${id}`, { desktop: true })
    await screen.findByRole('button', { name: 'Delete measurement' })
    const release = holdWrites()

    await click(user, 'Delete measurement')
    await follow(user, 'Settings')
    await heading('Settings')
    await release()

    expect(path()).toBe('/settings')
  })
})
