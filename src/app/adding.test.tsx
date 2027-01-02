import { cleanup, screen, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { makeShareLink } from '../data/shareLink.ts'
import type { Routine } from '../data/routines.ts'
import { renderApp } from '../test/renderApp.tsx'
import { addNewExercise, saveRoutine, startRoutine } from '../test/routineSteps.ts'

const stamp = { createdAt: 1, updatedAt: 1, deletedAt: null }
const about =
  'TrueBeta is a free tracker for climbing training. It works in your browser, without an account.'

/** The path, with the data after `#`, of a link to a Routine of one Pull-up. */
async function linkTo(name: string) {
  const routine: Routine = {
    ...stamp,
    id: 'routine',
    name,
    icon: 'power',
    colour: 2,
    prescriptions: [
      { id: '1', exerciseId: 'pull', sets: { min: 3, max: 3 }, amount: { min: 5, max: 5 } },
    ],
  }
  const pullUp = { ...stamp, id: 'pull', name: 'Pull-up', measureType: 'reps' as const }
  const { url } = await makeShareLink('/shared', routine, [pullUp], 7, new Date())
  return url
}

const heading = (name: string, level = 1) => screen.findByRole('heading', { level, name })
const addButton = () => screen.findByRole('button', { name: 'Add to my routines' })
const add = async (user: UserEvent) => user.click(await addButton())
const routineNames = async () =>
  within(await screen.findByRole('list', { name: 'Routines' }))
    .getAllByRole('link')
    .map((link) => link.textContent)
const said = (text: string) =>
  vi.waitFor(() =>
    expect(screen.getAllByRole('status').map((status) => status.textContent)).toContain(text),
  )

async function makeRoutine(user: UserEvent, name: string, exercise: string) {
  await startRoutine(user, name)
  await addNewExercise(user, exercise, 'Reps')
  await saveRoutine(user)
  await heading('Home')
}

describe('Adding a Shared Routine', () => {
  it('leads to Home, which says that it was added, without Undo', async () => {
    const { user } = renderApp(await linkTo('Pull day'))
    expect(await screen.findByText(about)).toBeDefined()

    await add(user)

    await heading('Home')
    await said('“Pull day” is added to your routines.')
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull()
    expect(await routineNames()).toEqual(['Pull day'])
    expect(window.location.pathname + window.location.hash).toBe('/')
  })

  it('takes the place of the page, so that Back does not offer it again', async () => {
    const path = await linkTo('Pull day')
    const { user } = renderApp('/')
    await heading('Home')
    const before = window.history.length
    window.history.pushState(null, '', path)
    window.dispatchEvent(new PopStateEvent('popstate'))

    await add(user)

    await heading('Home')
    expect(window.history.length).toBe(before + 1)
  })

  it('adds once on a double tap', async () => {
    const { user } = renderApp(await linkTo('Pull day'))

    await user.dblClick(await addButton())

    await heading('Home')
    expect(await routineNames()).toEqual(['Pull day'])
  })

  it('says beforehand that a taken name is numbered, and adds it so', async () => {
    const app = renderApp('/')
    await makeRoutine(app.user, 'pull day', 'Pull-up')
    cleanup()
    const { user } = renderApp(await linkTo('Pull day'))

    await addButton()
    expect(
      screen.getByText(
        (_, element) =>
          element?.textContent ===
          'You already have a routine “Pull day”. This one is added as Pull day (2).',
      ),
    ).toBeDefined()
    expect(screen.queryByText(about)).toBeNull()

    await add(user)

    await said('“Pull day (2)” is added to your routines.')
    expect(await routineNames()).toEqual(['pull day', 'Pull day (2)'])
  })

  it('says nothing about a name that is free', async () => {
    renderApp(await linkTo('Pull day'))

    await addButton()

    expect(screen.queryByText(/You already have a routine/)).toBeNull()
  })

  it('stays on the page when the device is full, and says so', async () => {
    const { user } = renderApp(await linkTo('Pull day'))
    await addButton()
    vi.spyOn(IDBObjectStore.prototype, 'add').mockImplementation(() => {
      throw new DOMException('Full', 'QuotaExceededError')
    })

    await add(user)

    expect((await screen.findByRole('alert')).textContent).toMatch(/device is full/i)
    expect(screen.getByRole('heading', { name: 'Shared routine' })).toBeDefined()
    expect(screen.getByText(about)).toBeDefined()
  })

  it('leaves a Session as it was, with its logged Sets and Rest timer', async () => {
    const app = renderApp('/')
    await startRoutine(app.user, 'Core')
    await addNewExercise(app.user, 'Plank', 'Reps')
    await app.user.click(screen.getByRole('button', { name: /^Plank/ }))
    await app.user.type(screen.getByRole('textbox', { name: 'Rest from' }), '90')
    await app.user.type(screen.getByRole('textbox', { name: 'Rest to' }), '90')
    await app.user.click(screen.getByRole('button', { name: 'Done' }))
    await saveRoutine(app.user)
    await app.user.click(await screen.findByRole('button', { name: 'Start Core' }))
    await app.user.click(await screen.findByRole('button', { name: 'Log set' }))
    await screen.findByRole('button', { name: 'Set 1, 5 reps' })
    const session = window.location.pathname
    const stillRunning = async () => {
      cleanup()
      renderApp(session)
      expect(await screen.findByRole('button', { name: 'Set 1, 5 reps' })).toBeDefined()
      expect(await screen.findByRole('button', { name: 'Skip rest' })).toBeDefined()
      cleanup()
    }

    // Only looking first, then adding.
    renderApp(await linkTo('Pull day'))
    await addButton()
    await stillRunning()
    const { user } = renderApp(await linkTo('Pull day'))
    await add(user)
    await heading('Home')
    await stillRunning()
  })
})
