import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderApp } from '../../test/renderApp.tsx'
import { addNewExercise, saveRoutine, startRoutine } from '../../test/routineSteps.ts'

const set = (number: number) =>
  within(screen.getByRole('group', { name: 'Sets' })).getByRole('button', {
    name: new RegExp(`^Set ${number},`),
  })

describe('the focus on a Set that is logged with the keyboard', () => {
  // The same button, so that a screen reader hears its new name and no new button.
  it('stays on the same button when the next Exercise comes, which is another list', async () => {
    const { user } = renderApp('/')
    await startRoutine(user, 'Pull day')
    await addNewExercise(user, 'Pull-up', 'Reps')
    await addNewExercise(user, 'Row', 'Reps')
    await saveRoutine(user)
    await user.click(await screen.findByRole('button', { name: 'Start Pull day' }))
    await screen.findByRole('heading', { level: 1, name: 'Pull-up' })
    for (const number of [1, 2]) {
      await user.click(screen.getByRole('button', { name: 'Log set' }))
      await screen.findByRole('button', { name: `Set ${number}, 5 reps` })
    }

    const third = set(3)
    const listName = () =>
      screen.getByRole('group', { name: 'Sets' }).getAttribute('data-motion-list')
    const pullUp = listName()
    third.focus()
    await user.keyboard('{Enter}')

    await screen.findByRole('heading', { level: 1, name: 'Row' })
    await waitFor(() => expect(third.getAttribute('aria-label')).toBe('Set 3, empty'))
    expect(document.activeElement).toBe(third)
    expect(listName()).not.toBe(pullUp)
  })
})
