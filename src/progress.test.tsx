import { screen, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
// Loaded up front: the first import of the chart library is too slow for a waiting test.
import './screens/progress/ProgressChart.tsx'
import { renderApp } from './test/renderApp.tsx'
import { addNewExercise, saveRoutine, startRoutine } from './test/routineSteps.ts'

type Measure = 'Reps' | 'Seconds'

const heading = (name: string) => screen.findByRole('heading', { level: 1, name })
const tab = (user: UserEvent, name: string) => user.click(screen.getByRole('link', { name }))
const click = (user: UserEvent, name: string) => user.click(screen.getByRole('button', { name }))
const chart = (name: string) => screen.findByRole('figure', { name })
const rows = () =>
  screen
    .getAllByRole('row')
    .map((row) => [...row.children].map((cell) => cell.textContent).join(' | '))

/** A Routine "Training" of these Exercises, each of three Sets. */
async function makeRoutine(user: UserEvent, exercises: [string, Measure][]) {
  await startRoutine(user, 'Training')
  for (const [name, measure] of exercises) await addNewExercise(user, name, measure)
  await saveRoutine(user)
  await screen.findByRole('button', { name: 'Start Training' })
}

/** Starts "Training" on a day of March 2026 and logs these values for its first Exercise. */
async function train(user: UserEvent, day: number, exercise: string, values: number[]) {
  vi.setSystemTime(new Date(2026, 2, day, 10))
  await tab(user, 'Home')
  await user.click(await screen.findByRole('button', { name: 'Start Training' }))
  await heading(exercise)
  for (const [index, value] of values.entries()) {
    const number = screen.getByRole('textbox', { name: /^(Reps|Seconds)$/ })
    await user.clear(number)
    await user.type(number, String(value))
    await click(user, 'Log set')
    // After the last Set the screen moves on.
    if (index < 2)
      await screen.findByRole('button', { name: new RegExp(`^Set ${index + 1}, ${value} `) })
  }
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 2, 1, 9))
})

describe('the Progress list', () => {
  it('shows every logged Exercise with the best Set of its latest Session', async () => {
    const { user } = renderApp('/')
    await makeRoutine(user, [
      ['Pull-up', 'Reps'],
      ['Never done', 'Reps'],
    ])
    await train(user, 2, 'Pull-up', [9])
    await train(user, 4, 'Pull-up', [6, 7, 5])

    await tab(user, 'Progress')

    const list = await screen.findByRole('list', { name: 'Exercises' })
    expect(
      within(list)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Pull-up7 reps'])
  })
})

describe('the progress of an Exercise', () => {
  it('shows the best Set of each Session in a chart, or in a table with the same data', async () => {
    const { user } = renderApp('/')
    await makeRoutine(user, [['Plank', 'Seconds']])
    await train(user, 2, 'Plank', [20, 35])
    await train(user, 9, 'Plank', [30])
    await tab(user, 'Progress')
    await user.click(await screen.findByRole('link', { name: /^Plank/ }))

    await heading('Plank')
    expect(screen.getByText('Best').parentElement?.textContent).toBe('Best35 s')
    const line = await chart('Plank, best Set per Session')
    expect(line.textContent).toContain('2 Mar 2026')
    expect(line.textContent).toContain('9 Mar 2026')
    expect(screen.queryByRole('table')).toBeNull()

    await click(user, 'Show table')
    expect(screen.queryByRole('figure')).toBeNull()
    expect(screen.getByRole('table', { name: 'Plank, best Set per Session' })).toBeDefined()
    expect(rows()).toEqual(['Date | Seconds', 'Mon, 9 Mar 2026 | 30', 'Mon, 2 Mar 2026 | 35'])

    await click(user, 'Show chart')
    expect(await chart('Plank, best Set per Session')).toBeDefined()
    await user.click(screen.getByRole('link', { name: 'Back' }))
    await heading('Progress')
  })

  it('gives one single Session a chart too', async () => {
    const { user } = renderApp('/')
    await makeRoutine(user, [['Pull-up', 'Reps']])
    await train(user, 2, 'Pull-up', [7])
    await tab(user, 'Progress')
    await user.click(await screen.findByRole('link', { name: /Pull-up/ }))

    const line = await chart('Pull-up, best Set per Session')
    expect(within(line).getAllByText('2 Mar 2026')).toHaveLength(1)
    expect(within(line).getByText('7')).toBeDefined()
  })

  it('leads back to the list for an Exercise that was never logged', async () => {
    renderApp('/progress/nothing-here')

    await heading('Progress')
    expect(window.location.pathname).toBe('/progress')
  })
})
