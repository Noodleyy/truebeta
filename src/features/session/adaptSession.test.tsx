import { cleanup, screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { renderApp } from '../../test/renderApp.tsx'
import { addNewExercise, saveRoutine, startRoutine } from '../../test/routineSteps.ts'

/** Makes a Routine of these Exercises, each 3 × 5 reps, and starts it. */
async function startPullDay(user: UserEvent, ...exercises: string[]) {
  await startRoutine(user, 'Pull day')
  for (const name of exercises) await addNewExercise(user, name, 'Reps')
  await saveRoutine(user)
  await user.click(await screen.findByRole('button', { name: 'Start Pull day' }))
  await heading(exercises[0]!)
}

const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const click = (user: UserEvent, name: string | RegExp) =>
  user.click(screen.getByRole('button', { name }))
const follow = async (user: UserEvent, name: string | RegExp) =>
  user.click(await screen.findByRole('link', { name }))
const circle = (name: string) => screen.findByRole('button', { name })
const sets = () =>
  within(screen.getByRole('group', { name: 'Sets' }))
    .getAllByRole('button', { name: /^Set \d/ })
    .map((set) => set.getAttribute('aria-label'))

/** Opens the list of all Exercises of the Session. */
async function openList(user: UserEvent) {
  // A sheet that still stands open closes once its change is stored.
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  await click(user, 'All exercises')
  return within(await screen.findByRole('dialog', { name: 'Exercises' }))
}

/**
 * Opens the list, waits until it shows these rows, and closes it. The screen behind it may have
 * moved on before the list is read anew.
 */
async function expectListed(user: UserEvent, expected: string[]) {
  const list = await openList(user)
  await waitFor(() =>
    expect(
      within(list.getByRole('list', { name: 'In this session' }))
        .getAllByRole('listitem')
        .map((row) => row.textContent),
    ).toEqual(expected),
  )
  await user.click(list.getByRole('button', { name: 'Close' }))
}

async function createInSheet(user: UserEvent, title: string, name: string, measure = 'Reps') {
  const sheet = within(await screen.findByRole('dialog', { name: title }))
  await user.type(sheet.getByRole('textbox', { name: 'New exercise' }), name)
  await user.click(sheet.getByRole('radio', { name: measure }))
  await user.click(sheet.getByRole('button', { name: 'Create exercise' }))
}

describe('the Exercises of a Session', () => {
  it('are all listed with what is logged, and the chosen one opens at its first empty Set', async () => {
    const { user } = renderApp('/')
    await startPullDay(user, 'Pull-up', 'Row', 'Curl')
    await click(user, 'Log set')
    await circle('Set 1, 5 reps')

    await expectListed(user, ['Pull-up1 / 3 sets', 'Row0 / 3 sets', 'Curl0 / 3 sets'])
    let list = await openList(user)
    expect(list.getByRole('button', { name: /^Pull-up/ }).getAttribute('aria-current')).toBe('true')
    await user.click(list.getByRole('button', { name: /^Curl/ }))
    await heading('Curl')
    expect(screen.queryByRole('dialog')).toBeNull()

    list = await openList(user)
    await user.click(list.getByRole('button', { name: /^Pull-up/ }))
    await heading('Pull-up')
    expect((await circle('Set 2, empty')).getAttribute('aria-current')).toBe('true')
  })

  it('can be added, also one made on the spot, with one empty Set', async () => {
    const { user } = renderApp('/')
    await startPullDay(user, 'Pull-up')

    const list = await openList(user)
    await user.click(list.getByRole('button', { name: 'Add exercise' }))
    await createInSheet(user, 'Add exercise', 'Plank', 'Seconds')

    await heading('Plank')
    await screen.findByRole('group', { name: 'Sets' })
    expect(sets()).toEqual(['Set 1, empty'])
    expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Seconds' }).value).toBe('10')
    await expectListed(user, ['Pull-up0 / 3 sets', 'Plank0 / 1 sets'])
  })

  it('can be swapped, which keeps what was already logged', async () => {
    const { user } = renderApp('/')
    await startPullDay(user, 'Pull-up', 'Row')
    await click(user, 'Log set')
    await circle('Set 1, 5 reps')

    let list = await openList(user)
    await user.click(list.getByRole('button', { name: 'Swap Pull-up' }))
    const sheet = within(await screen.findByRole('dialog', { name: 'Swap Pull-up' }))
    expect(sheet.queryByRole('button', { name: 'Pull-up' })).toBeNull()
    await createInSheet(user, 'Swap Pull-up', 'Ring row')
    await heading('Ring row')
    await expectListed(user, ['Pull-up1 / 1 sets', 'Ring row0 / 1 sets', 'Row0 / 3 sets'])

    // Nothing was logged for this one, so nothing of it stays.
    list = await openList(user)
    await user.click(list.getByRole('button', { name: 'Swap Row' }))
    await createInSheet(user, 'Swap Row', 'Curl')
    await heading('Curl')
    await expectListed(user, ['Pull-up1 / 1 sets', 'Ring row0 / 1 sets', 'Curl0 / 1 sets'])
  })

  it('can be removed, which shows the one after it', async () => {
    const { user } = renderApp('/')
    await startPullDay(user, 'Pull-up', 'Row', 'Curl')

    let list = await openList(user)
    await user.click(list.getByRole('button', { name: /^Row/ }))
    await heading('Row')
    list = await openList(user)
    await user.click(list.getByRole('button', { name: 'Remove Row' }))
    await heading('Curl')
    await expectListed(user, ['Pull-up0 / 3 sets', 'Curl0 / 3 sets'])

    list = await openList(user)
    await user.click(list.getByRole('button', { name: 'Remove Curl' }))
    await heading('Pull-up')
    list = await openList(user)
    await user.click(list.getByRole('button', { name: 'Remove Pull-up' }))
    await screen.findByRole('dialog', { name: 'Add exercise' })
  })

  it('can be put back after removing one that holds something, also the only one', async () => {
    const { user } = renderApp('/')
    await startPullDay(user, 'Pull-up', 'Row')
    await click(user, 'Log set')
    await circle('Set 1, 5 reps')

    let list = await openList(user)
    await user.click(list.getByRole('button', { name: 'Remove Row' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    // Nothing was lost, so there is nothing to put back.
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull()

    list = await openList(user)
    await user.click(list.getByRole('button', { name: 'Remove Pull-up' }))
    await heading('Pull day')
    expect(screen.getByRole('status').textContent).toBe('Pull-up removed')
    expect(screen.queryByRole('dialog')).toBeNull()
    await click(user, 'Undo')

    await heading('Pull-up')
    await circle('Set 1, 5 reps')
    expect(screen.getByRole('status').textContent).toBe('')
    await expectListed(user, ['Pull-up1 / 3 sets'])
  })

  it('come back in their own place, and on screen', async () => {
    const { user } = renderApp('/')
    await startPullDay(user, 'Pull-up', 'Row')
    await click(user, 'Log set')
    await circle('Set 1, 5 reps')

    const list = await openList(user)
    await user.click(list.getByRole('button', { name: 'Remove Pull-up' }))
    await heading('Row')
    await click(user, 'Undo')
    await heading('Pull-up')
    await expectListed(user, ['Pull-up1 / 3 sets', 'Row0 / 3 sets'])
  })

  it('change without changing the Routine', async () => {
    const { user } = renderApp('/')
    await startPullDay(user, 'Pull-up', 'Row')
    let list = await openList(user)
    await user.click(list.getByRole('button', { name: 'Remove Row' }))
    list = await openList(user)
    await user.click(list.getByRole('button', { name: 'Swap Pull-up' }))
    await createInSheet(user, 'Swap Pull-up', 'Ring row')
    await heading('Ring row')

    await follow(user, 'Home')
    await follow(user, 'Pull day')
    const planned = within(await screen.findByRole('list', { name: 'Exercises' }))
    expect(planned.getAllByRole('listitem').map((row) => row.textContent)).toEqual([
      'Pull-up3 × 5',
      'Row3 × 5',
    ])
  })

  it('can be left unfinished to go to the summary', async () => {
    const { user } = renderApp('/')
    await startPullDay(user, 'Pull-up', 'Row')
    await click(user, 'Log set')
    await circle('Set 1, 5 reps')

    const list = await openList(user)
    await user.click(list.getByRole('link', { name: 'Finish' }))

    const logged = within(await screen.findByRole('list', { name: 'Logged' }))
    expect(logged.getAllByRole('listitem').map((row) => row.textContent)).toEqual(['Pull-up5 reps'])
  })

  it('says so when a change cannot be saved', async () => {
    const { user } = renderApp('/')
    await startPullDay(user, 'Pull-up', 'Row')
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
      throw new DOMException('Full', 'QuotaExceededError')
    })

    const list = await openList(user)
    await user.click(list.getByRole('button', { name: 'Remove Row' }))
    expect((await list.findByRole('alert')).textContent).toMatch(/device is full/i)
    await user.click(list.getByRole('button', { name: 'Add exercise' }))
    const sheet = within(await screen.findByRole('dialog', { name: 'Add exercise' }))
    await user.click(sheet.getByRole('button', { name: 'Row' }))
    expect((await sheet.findByRole('alert')).textContent).toMatch(/device is full/i)
  })
})

describe('the note of a Session exercise', () => {
  it('is kept with that Exercise and shown in the summary, also without a logged Set', async () => {
    const { user } = renderApp('/')
    await startPullDay(user, 'Pull-up', 'Row')

    await click(user, 'Exercise note, none')
    const sheet = within(await screen.findByRole('dialog', { name: 'Exercise note' }))
    await user.type(sheet.getByRole('textbox', { name: 'Note' }), 'Sore elbow')
    await user.click(sheet.getByRole('button', { name: 'Done' }))
    await circle('Exercise note, Sore elbow')

    const list = await openList(user)
    await user.click(list.getByRole('button', { name: /^Row/ }))
    await heading('Row')
    await circle('Exercise note, none')

    // Leaving would discard a Session that holds nothing.
    await follow(user, 'History')
    await follow(user, /Pull day/)
    const logged = within(await screen.findByRole('list', { name: 'Logged' }))
    expect(logged.getAllByRole('listitem').map((row) => row.textContent)).toEqual([
      'Pull-upSore elbow',
    ])
  })

  it('stays when the Exercise is swapped, and can be emptied', async () => {
    const { user } = renderApp('/')
    await startPullDay(user, 'Pull-up')
    await click(user, 'Exercise note, none')
    await user.type(await screen.findByRole('textbox', { name: 'Note' }), 'Sore')
    await click(user, 'Done')
    await circle('Exercise note, Sore')

    let list = await openList(user)
    await user.click(list.getByRole('button', { name: 'Swap Pull-up' }))
    await createInSheet(user, 'Swap Pull-up', 'Row')
    await heading('Row')
    await expectListed(user, ['Pull-up0 / 0 sets', 'Row0 / 1 sets'])

    list = await openList(user)
    await user.click(list.getByRole('button', { name: /^Pull-up/ }))
    await heading('Pull-up')
    await click(user, 'Log set')
    await heading('Row')
    list = await openList(user)
    await user.click(list.getByRole('button', { name: /^Pull-up/ }))
    await circle('Set 1, 5 reps')
    await click(user, 'Exercise note, Sore')
    await user.clear(await screen.findByRole('textbox', { name: 'Note' }))
    await click(user, 'Done')
    await circle('Exercise note, none')
  })
})

describe('an empty Session', () => {
  it('starts from Home by choosing an Exercise, and is kept once something is logged', async () => {
    const { user } = renderApp('/')
    await user.click(await screen.findByRole('button', { name: 'Start empty session' }))
    await heading('Session')
    await createInSheet(user, 'Add exercise', 'Pull-up')

    await heading('Pull-up')
    await screen.findByRole('group', { name: 'Sets' })
    expect(sets()).toEqual(['Set 1, empty'])
    await click(user, 'Log set')
    await screen.findByRole('list', { name: 'Logged' })
    await follow(user, 'Done')
    await heading('Home')
    await follow(user, 'History')
    await follow(user, /^Session/)
    await screen.findByText('5 reps')
  })

  it('offers the choice again after closing it, and is discarded when nothing is chosen', async () => {
    const { user } = renderApp('/')
    await user.click(await screen.findByRole('button', { name: 'Start empty session' }))
    const sheet = within(await screen.findByRole('dialog', { name: 'Add exercise' }))
    await user.click(sheet.getByRole('button', { name: 'Close' }))
    await click(user, 'Add exercise')
    await screen.findByRole('dialog', { name: 'Add exercise' })
    const abandoned = window.location.pathname

    await follow(user, 'Home')
    await heading('Home')
    cleanup()
    renderApp(abandoned)
    await heading('Home')
  })

  it('starts an Exercise from last time', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 2, 1, 10))
    const { user } = renderApp('/')
    await startPullDay(user, 'Pull-up')
    await click(user, 'Added weight, none')
    await user.type(await screen.findByRole('textbox', { name: 'Added weight' }), '10')
    await click(user, 'Done')
    await circle('Added weight, 10 kg')
    await click(user, 'Increase reps')
    await click(user, 'Log set')
    await circle('Set 1, 6 reps')

    vi.setSystemTime(new Date(2026, 2, 2, 10))
    await follow(user, 'Home')
    await user.click(await screen.findByRole('button', { name: 'Start empty session' }))
    const sheet = within(await screen.findByRole('dialog', { name: 'Add exercise' }))
    await user.click(sheet.getByRole('button', { name: 'Pull-up' }))

    await circle('Added weight, 10 kg')
    expect(sets()).toEqual(['Set 1, empty'])
    expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Reps' }).value).toBe('6')
    expect(screen.getByText('Last time: 6 reps')).toBeDefined()
  })
})
