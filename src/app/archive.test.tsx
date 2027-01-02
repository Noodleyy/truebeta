import { screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { renderApp } from '../test/renderApp.tsx'
import { addingDone, addNewExercise, saveRoutine, startRoutine } from '../test/routineSteps.ts'

const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const click = async (user: UserEvent, name: string) =>
  user.click(await screen.findByRole('button', { name }))
const follow = async (user: UserEvent, name: string | RegExp) =>
  user.click(await screen.findByRole('link', { name }))
const routineNames = async () =>
  within(await screen.findByRole('list', { name: 'Routines' }))
    .getAllByRole('listitem')
    .map((item) => item.textContent)

async function makeRoutine(user: UserEvent, name: string, exercise: string) {
  await startRoutine(user, name)
  await addNewExercise(user, exercise, 'Reps')
  await saveRoutine(user)
  await screen.findByRole('button', { name: `Start ${name}` })
}

/** Starts the Routine, logs one Set and goes back Home. */
async function train(user: UserEvent, routine: string, exercise: string) {
  await click(user, `Start ${routine}`)
  await heading(exercise)
  await click(user, 'Log set')
  await screen.findByRole('button', { name: /^Set 1, 5 / })
  await follow(user, 'Home')
  await heading('Home')
}

describe('tidying up Routines', () => {
  it('deletes a Routine that was never started, and brings it back with Undo', async () => {
    const { user } = renderApp('/')
    await makeRoutine(user, 'Pull day', 'Pull-up')
    await follow(user, 'Pull day')
    await heading('Edit routine')
    expect(screen.queryByRole('button', { name: 'Archive routine' })).toBeNull()

    await click(user, 'Delete routine')

    await heading('Home')
    // By its text: the empty Home has a second status line, once it knows that it is empty.
    expect(screen.getByText('Pull day deleted').getAttribute('role')).toBe('status')
    expect(screen.queryByRole('link', { name: 'Pull day' })).toBeNull()
    expect(screen.queryByText('Archived')).toBeNull()

    await click(user, 'Undo')

    expect(await screen.findByRole('link', { name: 'Pull day' })).toBeDefined()
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull())
  })

  it('archives a started Routine, keeps its Sessions, and brings it back', async () => {
    const { user } = renderApp('/')
    await makeRoutine(user, 'Pull day', 'Pull-up')
    await makeRoutine(user, 'Legs', 'Squat')
    await train(user, 'Pull day', 'Pull-up')
    await follow(user, /^Pull day/)
    await heading('Edit routine')
    expect(screen.queryByRole('button', { name: 'Delete routine' })).toBeNull()

    await click(user, 'Archive routine')

    await heading('Home')
    expect(screen.getByRole('status').textContent).toBe('Pull day archived')
    expect(await routineNames()).toEqual(['Legs'])
    await click(user, 'Undo')
    await screen.findByRole('link', { name: /^Pull day/ })
    // The message leaves by a navigation to Home, which would undo a link followed before it.
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull())

    await follow(user, /^Pull day/)
    await click(user, 'Archive routine')
    await heading('Home')
    await follow(user, 'History')
    expect((await screen.findByRole('list', { name: 'Sessions' })).textContent).toContain(
      'Pull day',
    )

    await follow(user, 'Home')
    const group = (await screen.findByText('Archived')).closest('details')!
    expect(group.open).toBe(false)
    await user.click(within(group).getByText('Archived'))
    await click(user, 'Bring back Pull day')

    expect(await screen.findByRole('link', { name: /^Pull day/ })).toBeDefined()
    expect(screen.queryByText('Archived')).toBeNull()
  })
})

describe('tidying up Exercises', () => {
  const sheet = (name = 'Add exercise') => within(screen.getByRole('dialog', { name }))
  const choices = () =>
    sheet()
      .queryAllByRole('listitem')
      .map((item) => item.textContent)

  it('deletes an unused Exercise from the choice list, and brings it back with Undo', async () => {
    const { user } = renderApp('/')
    await startRoutine(user, 'Core')
    await addNewExercise(user, 'Typo', 'Reps')
    // Taken out of the draft again, and the draft is never saved.
    await follow(user, 'Home')
    await follow(user, 'New routine')
    await click(user, 'Add exercise')
    expect(sheet().queryByRole('button', { name: 'Archive Typo' })).toBeNull()

    await user.click(await screen.findByRole('button', { name: 'Delete Typo' }))

    const undo = await sheet().findByRole('button', { name: 'Undo' })
    await waitFor(() => expect(document.activeElement).toBe(undo))
    expect(sheet().getByRole('status').textContent).toBe('Typo deleted')
    // The list is read anew after the message has come.
    await waitFor(() => expect(choices()).toEqual([]))
    await click(user, 'Undo')
    expect(await sheet().findByRole('button', { name: 'Typo' })).toBeDefined()
    await waitFor(() => expect(sheet().queryByRole('button', { name: 'Undo' })).toBeNull())
  })

  it('only archives an Exercise that a Routine holds, also one that is not saved yet', async () => {
    const { user } = renderApp('/')
    await makeRoutine(user, 'Pull day', 'Pull-up')
    await follow(user, 'New routine')
    await addNewExercise(user, 'Row', 'Reps')
    await click(user, 'Add exercise')

    expect(await screen.findByRole('button', { name: 'Archive Pull-up' })).toBeDefined()
    expect(screen.getByRole('button', { name: 'Archive Row' })).toBeDefined()
    expect(screen.queryByRole('button', { name: /^Delete/ })).toBeNull()

    await click(user, 'Archive Pull-up')
    await sheet().findByRole('button', { name: 'Undo' })
    expect(sheet().getByRole('status').textContent).toBe('Pull-up archived')
    await waitFor(() => expect(choices()).toEqual(['Row']))
  })

  /** A logged "Pull-up" in "Pull day", on its Progress screen. */
  async function onProgressOfPullUp() {
    const app = renderApp('/')
    await makeRoutine(app.user, 'Pull day', 'Pull-up')
    await train(app.user, 'Pull day', 'Pull-up')
    await follow(app.user, 'Progress')
    await follow(app.user, /^Pull-up/)
    await heading('Pull-up')
    return app
  }

  it('archives an Exercise from its progress, with Undo', async () => {
    const { user } = await onProgressOfPullUp()

    await click(user, 'Archive exercise')

    await heading('Progress')
    expect(screen.getByRole('status').textContent).toBe('Pull-up archived')
    expect(screen.queryByRole('list', { name: 'Exercises' })).toBeNull()
    await click(user, 'Undo')
    expect(await screen.findByRole('list', { name: 'Exercises' })).toBeDefined()
    expect(screen.queryByText('Archived')).toBeNull()
  })

  it('keeps a Routine with an Archived Exercise working, and Progress complete', async () => {
    const { user } = await onProgressOfPullUp()
    await click(user, 'Archive exercise')
    await heading('Progress')

    // Not to be chosen any more.
    await follow(user, 'Home')
    await follow(user, 'New routine')
    await click(user, 'Add exercise')
    expect(choices()).toEqual([])
    await click(user, 'Close')

    // But the Routine that has it is as it was.
    await follow(user, 'Home')
    await follow(user, /^Pull day/)
    expect(await screen.findByRole('button', { name: /^Pull-up/ })).toBeDefined()
    await follow(user, 'Back')
    await train(user, 'Pull day', 'Pull-up')

    // Its progress is still there to see, and it can come back.
    await follow(user, 'Progress')
    const group = (await screen.findByText('Archived')).closest('details')!
    expect(group.open).toBe(false)
    await follow(user, 'Pull-up')
    await heading('Pull-up')
    expect(screen.queryByRole('button', { name: 'Archive exercise' })).toBeNull()
    await follow(user, 'Back')
    await click(user, 'Bring back Pull-up')

    expect(await screen.findByRole('list', { name: 'Exercises' })).toBeDefined()
    expect(screen.queryByText('Archived')).toBeNull()
  })

  it('brings back an Archived Exercise that was never logged', async () => {
    const { user } = renderApp('/')
    await makeRoutine(user, 'Pull day', 'Pull-up')
    await follow(user, 'Pull day')
    await click(user, 'Add exercise')
    await click(user, 'Archive Pull-up')
    await click(user, 'Close')
    await follow(user, 'Back')

    await follow(user, 'Progress')
    expect(await screen.findByText('Pull-up')).toBeDefined()
    expect(screen.queryByRole('link', { name: 'Pull-up' })).toBeNull()
    await click(user, 'Bring back Pull-up')

    await follow(user, 'Home')
    await follow(user, 'New routine')
    await click(user, 'Add exercise')
    expect(await screen.findByRole('button', { name: 'Pull-up' })).toBeDefined()
  })
})

describe('an old Undo, reached again with the browser', () => {
  it('brings the Exercises of a deleted Routine back with it, as Archived', async () => {
    const { user } = renderApp('/')
    await makeRoutine(user, 'Pull day', 'Pull-up')
    await follow(user, 'Pull day')
    await click(user, 'Delete routine')
    await heading('Home')
    await follow(user, 'New routine')
    await click(user, 'Add exercise')
    await click(user, 'Delete Pull-up')
    await screen.findByRole('button', { name: 'Undo' })
    await click(user, 'Close')

    window.history.back()
    await heading('Home')
    await click(user, 'Undo')

    await follow(user, 'Pull day')
    expect(await screen.findByRole('button', { name: /^Pull-up/ })).toBeDefined()
  })
})

describe('what counts as used', () => {
  it('counts an Exercise that only a Session refers to', async () => {
    const { user } = renderApp('/')
    await click(user, 'Start empty session')
    await click(user, 'Add exercise')
    const picker = within(await screen.findByRole('dialog', { name: 'Add exercise' }))
    await user.type(picker.getByRole('textbox', { name: 'New exercise' }), 'Dip')
    await user.click(picker.getByRole('button', { name: 'Create exercise' }))
    await addingDone()
    // No tidying up in the middle of a Session.
    await click(user, 'Log set')
    // Its only Set: on to the summary, which would take back a move made before that.
    await screen.findByRole('textbox', { name: 'Note' })
    await follow(user, 'Home')

    await follow(user, 'New routine')
    await click(user, 'Add exercise')

    expect(await screen.findByRole('button', { name: 'Archive Dip' })).toBeDefined()
    expect(screen.queryByRole('button', { name: 'Delete Dip' })).toBeNull()
  })

  it('does not count a Session that was left without anything logged', async () => {
    const { user } = renderApp('/')
    await makeRoutine(user, 'Pull day', 'Pull-up')
    await click(user, 'Start Pull day')
    await heading('Pull-up')
    await follow(user, 'Home')
    await follow(user, 'Pull day')

    expect(await screen.findByRole('button', { name: 'Delete routine' })).toBeDefined()
  })
})
