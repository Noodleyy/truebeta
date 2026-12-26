import { screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { renderApp } from '../test/renderApp.tsx'
import { addNewExercise, saveRoutine, startRoutine } from '../test/routineSteps.ts'

const heading = (name: string, level = 1) => screen.findByRole('heading', { level, name })
const click = (user: UserEvent, name: string | RegExp) =>
  user.click(screen.getByRole('button', { name }))
const nav = () => screen.getByRole('navigation', { name: 'Main' })
const goTo = (user: UserEvent, name: string) =>
  user.click(within(nav()).getByRole('link', { name }))
const list = (name: 'Sessions' | 'Exercises') => screen.getByRole('list', { name })
const rows = (name: 'Sessions' | 'Exercises') => within(list(name)).getAllByRole('link')
const row = (name: 'Sessions' | 'Exercises', text: string) =>
  within(list(name)).getByRole('link', { name: new RegExp(text) })
const marked = (name: 'Sessions' | 'Exercises') =>
  rows(name)
    .filter((link) => link.hasAttribute('aria-current'))
    .map((link) => link.textContent)
const note = () => screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Note' })

/** A Routine of one Exercise, and one logged Set of a Session of it. */
async function logSession(user: UserEvent, routine: string, exercise: string) {
  await goTo(user, 'Home')
  await heading('Home')
  await startRoutine(user, routine)
  await addNewExercise(user, exercise, 'Reps')
  await saveRoutine(user)
  await user.click(await screen.findByRole('button', { name: `Start ${routine}` }))
  await heading(exercise)
  await user.click(await screen.findByRole('button', { name: 'Log set' }))
  await screen.findByRole('button', { name: 'Set 1, 5 reps' })
}

/** Two Sessions, "Core" the newer one, seen at History. */
async function history() {
  const app = renderApp('/', { desktop: true })
  await heading('Home')
  await logSession(app.user, 'Pull day', 'Pull-up')
  await logSession(app.user, 'Core', 'Plank')
  await goTo(app.user, 'History')
  await heading('History')
  await heading('Core', 2)
  return app
}

async function progress() {
  const app = await history()
  await goTo(app.user, 'Progress')
  await heading('Progress')
  await heading('Plank', 2)
  return app
}

describe('History beside the summary', () => {
  it('shows the newest Session at /history, with its row marked', async () => {
    await history()

    expect(window.location.pathname).toBe('/history')
    expect(marked('Sessions')).toEqual([expect.stringContaining('Core')])
    expect(screen.getAllByRole('main')).toHaveLength(1)
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(document.title).toBe('History – TrueBeta')
    expect(screen.queryByRole('link', { name: 'Done' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Back' })).toBeNull()
  })

  it('shows the chosen Session at its URL, and the focus stays on its row', async () => {
    const { user } = await history()

    await user.click(row('Sessions', 'Pull day'))

    await heading('Pull day', 2)
    await waitFor(() => expect(window.location.pathname).toMatch(/^\/sessions\/.+\/summary$/))
    await waitFor(() => expect(marked('Sessions')).toEqual([expect.stringContaining('Pull day')]))
    await waitFor(() => expect(document.activeElement).toBe(row('Sessions', 'Pull day')))
    await waitFor(() => expect(document.title).toBe('Pull day – TrueBeta'))
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('History')
    expect(screen.queryByRole('link', { name: 'Done' })).toBeNull()
  })

  it('shows the newest one after deleting, with a way to undo it', async () => {
    const { user } = await history()
    await user.click(row('Sessions', 'Core'))
    await heading('Core', 2)

    await click(user, 'Delete session')

    await heading('Pull day', 2)
    await waitFor(() => expect(window.location.pathname).toBe('/history'))
    const undo = await screen.findByRole('button', { name: 'Undo', description: 'Core deleted' })
    await waitFor(() => expect(document.activeElement).toBe(undo))
    await user.click(undo)
    await waitFor(() => expect(rows('Sessions')).toHaveLength(2))
    await waitFor(() => expect(document.activeElement).toBe(row('Sessions', 'Core')))
  })

  it('shows the newest again when History is chosen anew', async () => {
    const { user } = await history()
    const field = screen.getByLabelText('Date and time')
    await user.clear(field)
    await user.type(field, '2001-02-03T10:00')
    await waitFor(() => expect(rows('Sessions')[1]!.textContent).toContain('2001'))

    await goTo(user, 'History')

    await heading('Pull day', 2)
    await waitFor(() => expect(marked('Sessions')).toEqual([expect.stringContaining('Pull day')]))
  })

  it('stays with a Session that is being edited, when another becomes the newest', async () => {
    const { user } = await history()

    const field = screen.getByLabelText('Date and time')
    await user.clear(field)
    await user.type(field, '2001-02-03T10:00')

    await waitFor(() => expect(rows('Sessions')[1]!.textContent).toContain('2001'))
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Core')
    expect(marked('Sessions')).toEqual([expect.stringContaining('Core')])
  })

  it('keeps the summary and what was typed across 1024 px', async () => {
    const { user, resize } = await history()
    await user.click(row('Sessions', 'Pull day'))
    await heading('Pull day', 2)
    await user.type(note(), 'Stro')
    const field = note()

    resize(false)

    await heading('Pull day')
    expect(screen.queryByRole('list', { name: 'Sessions' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Done' })).toBeDefined()
    expect(note()).toBe(field)

    resize(true)

    await heading('Pull day', 2)
    expect(note()).toBe(field)
    expect(note().value).toBe('Stro')
  })

  it('keeps what was shown at /history until the athlete moves on', async () => {
    const { user, resize } = await history()
    const field = note()

    resize(false)
    expect(screen.queryByRole('textbox', { name: 'Note' })).toBeNull()
    expect(rows('Sessions')).toHaveLength(2)

    resize(true)
    expect(note()).toBe(field)

    resize(false)
    await user.click(row('Sessions', 'Pull day'))
    await heading('Pull day')
    expect(screen.queryByRole('list', { name: 'Sessions' })).toBeNull()
  })

  it('leaves a just finished Session alone, also after a resize, until another is chosen', async () => {
    const { user, resize } = renderApp('/', { desktop: true })
    await heading('Home')
    resize(false)
    await startRoutine(user, 'Core')
    await addNewExercise(user, 'Plank', 'Reps')
    await saveRoutine(user)
    await user.click(await screen.findByRole('button', { name: 'Start Core' }))
    await heading('Plank')
    await user.click(await screen.findByRole('button', { name: 'Log set' }))
    await screen.findByRole('button', { name: 'Set 1, 5 reps' })
    await click(user, 'All exercises')
    await user.click(screen.getByRole('link', { name: 'Finish' }))
    await heading('Core')

    resize(true)

    await heading('Core')
    expect(screen.queryByRole('list', { name: 'Sessions' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Done' })).toBeDefined()

    await goTo(user, 'History')
    await heading('Core', 2)
    await user.click(row('Sessions', 'Core'))
    await heading('Core', 2)
    expect(list('Sessions')).toBeDefined()
  })

  it('has only the hint without any Session', async () => {
    const { user } = renderApp('/', { desktop: true })
    await heading('Home')

    await goTo(user, 'History')

    await screen.findByText('Your sessions will show up here.')
    expect(screen.queryByRole('heading', { level: 2 })).toBeNull()
  })

  it('is not there on a phone', async () => {
    const { user } = renderApp('/')
    await heading('Home')
    await user.click(screen.getByRole('link', { name: 'History' }))
    await heading('History')

    expect(screen.queryByRole('textbox', { name: 'Note' })).toBeNull()
  })
})

describe('Progress beside the charts', () => {
  it('shows the first Exercise at /progress, with its row marked', async () => {
    await progress()

    expect(window.location.pathname).toBe('/progress')
    expect(marked('Exercises')).toEqual([expect.stringContaining('Plank')])
    expect(screen.getAllByRole('main')).toHaveLength(1)
    expect(document.title).toBe('Progress – TrueBeta')
    expect(screen.queryByRole('link', { name: 'Back' })).toBeNull()
  })

  it('shows the chosen one, keeps the focus on its row, and the table across 1024 px', async () => {
    const { user, resize } = await progress()

    await user.click(row('Exercises', 'Pull-up'))

    await heading('Pull-up', 2)
    expect(document.activeElement).toBe(row('Exercises', 'Pull-up'))
    await waitFor(() => expect(document.title).toBe('Pull-up – TrueBeta'))
    await click(user, 'Show table')
    const table = screen.getByRole('table')

    resize(false)
    await heading('Pull-up')
    expect(screen.queryByRole('list', { name: 'Exercises' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Back' })).toBeDefined()
    resize(true)

    expect(screen.getByRole('table')).toBe(table)
  })

  it('marks the row of an Archived one in its group', async () => {
    const { user } = await progress()
    await click(user, 'Archive exercise')
    await heading('Pull-up', 2)
    await user.click(await screen.findByText('Archived'))

    const archived = screen.getByRole('list', { name: 'Archived exercises' })
    await user.click(within(archived).getByRole('link', { name: 'Plank' }))

    await heading('Plank', 2)
    const link = within(screen.getByRole('list', { name: 'Archived exercises' })).getByRole('link')
    await waitFor(() => expect(link.getAttribute('aria-current')).toBe('true'))
  })

  it('moves on to the next Exercise after archiving the one shown', async () => {
    const { user } = await progress()

    await click(user, 'Archive exercise')

    await heading('Pull-up', 2)
    expect(await screen.findByRole('button', { name: 'Undo' })).toBeDefined()
    const group = (await screen.findByText('Archived')).closest('details')!
    // Archiving what is shown does not open it.
    await waitFor(() => expect(group.open).toBe(false))
  })

  it('has only the hint without anything logged', async () => {
    const { user } = renderApp('/', { desktop: true })
    await heading('Home')

    await goTo(user, 'Progress')

    await screen.findByText('Your progress will show up here.')
    expect(screen.queryByRole('heading', { level: 2 })).toBeNull()
  })
})
