import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderApp } from '../../test/renderApp.tsx'
import { addNewExercise, saveRoutine, startRoutine } from '../../test/routineSteps.ts'

const set = (number: number) =>
  within(screen.getByRole('group', { name: 'Sets' })).getByRole('button', {
    name: new RegExp(`^Set ${number},`),
  })

describe('the focus on a Set that is logged with the keyboard', () => {
  it('stays on the Set with the same number when the next Exercise comes', async () => {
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

    set(3).focus()
    await user.keyboard('{Enter}')

    await screen.findByRole('heading', { level: 1, name: 'Row' })
    await waitFor(() => expect(document.activeElement).toBe(set(3)))
  })
})
