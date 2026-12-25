import { screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { renderApp } from '../../test/renderApp.tsx'
import { addNewExercise, saveRoutine, startRoutine } from '../../test/routineSteps.ts'

const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const click = (user: UserEvent, name: string | RegExp) =>
  user.click(screen.getByRole('button', { name }))
const circle = (name: string) => screen.findByRole('button', { name })
const follow = async (user: UserEvent, name: string | RegExp) =>
  user.click(await screen.findByRole('link', { name }))
const sets = () =>
  within(screen.getByRole('group', { name: 'Sets' }))
    .getAllByRole('button', { name: /^Set \d/ })
    .map((set) => set.getAttribute('aria-label'))

/** Starts a Session of Pull-up, 3 × 5, and logs two of its Sets. */
async function logTwoSets(user: UserEvent) {
  await startRoutine(user, 'Pull day')
  await addNewExercise(user, 'Pull-up', 'Reps')
  await saveRoutine(user)
  await user.click(await screen.findByRole('button', { name: 'Start Pull day' }))
  await heading('Pull-up')
  await click(user, 'Log set')
  await circle('Set 1, 5 reps')
  await click(user, 'Log set')
  await circle('Set 2, 5 reps')
}

describe('taking back a Set', () => {
  it('empties its place and leaves the rest of the Exercise as it was', async () => {
    const { user } = renderApp('/')
    await logTwoSets(user)
    await click(user, 'Added weight, none')
    await user.type(screen.getByRole('textbox', { name: 'Added weight' }), '10')
    await click(user, 'Done')
    await circle('Added weight, 10 kg')

    await click(user, 'Set 1, 5 reps')
    await click(user, 'Take back set 1')

    await circle('Set 1, empty')
    expect(sets()).toEqual(['Set 1, empty', 'Set 2, 5 reps', 'Set 3, empty'])
    expect(screen.getByRole('button', { name: 'Added weight, 10 kg' })).toBeDefined()
    // Nothing left to take back in this place.
    await waitFor(() => expect(screen.queryByRole('button', { name: /^Take back/ })).toBeNull())
  })

  it('asks nothing, and can be undone with the keyboard', async () => {
    const { user } = renderApp('/')
    await logTwoSets(user)
    await click(user, 'Set 2, 5 reps')

    await click(user, 'Take back set 2')

    expect(screen.queryByRole('dialog')).toBeNull()
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Undo', description: 'Pull-up set 2 taken back' }),
      ),
    )
    await user.keyboard('{Enter}')

    const restored = await circle('Set 2, 5 reps')
    await waitFor(() => expect(document.activeElement).toBe(restored))
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull())
  })

  it('offers no undo once that Exercise is swapped, which moves its Sets up', async () => {
    const { user } = renderApp('/')
    await logTwoSets(user)
    await click(user, 'Set 1, 5 reps')
    await click(user, 'Take back set 1')
    await circle('Set 1, empty')

    await click(user, 'All exercises')
    await click(user, 'Swap Pull-up')
    await user.type(screen.getByRole('textbox', { name: 'New exercise' }), 'Row')
    await click(user, 'Create exercise')

    await heading('Row')
    // The Sets show once the new Exercise has loaded, and the message with them.
    await screen.findByRole('group', { name: 'Sets' })
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull())
  })

  it('takes it out of the summary, Progress and last time, also in a past Session', async () => {
    const { user } = renderApp('/')
    await logTwoSets(user)
    await click(user, 'Increase reps')
    await click(user, 'Log set')
    await screen.findByRole('textbox', { name: 'Note' })
    await follow(user, 'Done')
    await follow(user, 'History')
    await follow(user, /Pull day/)
    await follow(user, /^Pull-up/)
    await heading('Pull-up')

    // The highest one: the best Set of this Session.
    await click(user, 'Set 3, 6 reps')
    await click(user, 'Take back set 3')
    await circle('Set 3, empty')

    await follow(user, 'Back')
    expect(await screen.findByText('5 · 5 reps')).toBeDefined()
    await follow(user, 'Progress')
    expect((await screen.findByRole('link', { name: /Pull-up/ })).textContent).toContain('5 reps')
    await follow(user, 'Home')
    await user.click(await screen.findByRole('button', { name: 'Start Pull day' }))
    await heading('Pull-up')
    expect(screen.getByText('Last time: 5 reps')).toBeDefined()
    await click(user, 'Set 3, empty')
    await waitFor(() => expect(screen.queryByText(/^Last time/)).toBeNull())
  })

  it('brings back the logged number, not one typed into the emptied place', async () => {
    const { user } = renderApp('/')
    await logTwoSets(user)
    await click(user, 'Set 2, 5 reps')
    await click(user, 'Take back set 2')
    await circle('Set 2, empty')
    await user.clear(screen.getByRole('textbox', { name: 'Reps' }))
    await user.type(screen.getByRole('textbox', { name: 'Reps' }), '8')

    await click(user, 'Undo')

    await circle('Set 2, 5 reps')
    await waitFor(() =>
      expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Reps' }).value).toBe('5'),
    )
  })

  it('can still be undone after another Exercise is swapped', async () => {
    const { user } = renderApp('/')
    await logTwoSets(user)
    await click(user, 'All exercises')
    await click(user, 'Add exercise')
    await user.type(screen.getByRole('textbox', { name: 'New exercise' }), 'Row')
    await click(user, 'Create exercise')
    await heading('Row')
    await click(user, 'All exercises')
    await click(user, /^Pull-up/)
    await heading('Pull-up')
    await user.click(await circle('Set 1, 5 reps'))
    await click(user, 'Take back set 1')
    await circle('Set 1, empty')

    await click(user, 'All exercises')
    await click(user, 'Swap Row')
    await user.type(screen.getByRole('textbox', { name: 'New exercise' }), 'Dip')
    await click(user, 'Create exercise')
    await heading('Dip')
    await user.click(await screen.findByRole('button', { name: 'Undo' }))

    await heading('Pull-up')
    await circle('Set 1, 5 reps')
  })
})
