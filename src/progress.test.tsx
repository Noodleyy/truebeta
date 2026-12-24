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
const click = (user: UserEvent, name: string | RegExp) =>
  user.click(screen.getByRole('button', { name }))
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

/** Picks a Progression step on the logging screen, and waits for it to be stored. */
async function pickStep(user: UserEvent, step: string) {
  await click(user, /^Progression step,/)
  const sheet = screen.getByRole('dialog', { name: 'Progression step' })
  await user.click(within(sheet).getByRole('button', { name: step }))
  await screen.findByRole('button', { name: `Progression step, ${step}` })
}

async function addWeight(user: UserEvent, kg: string) {
  await click(user, /^Added weight,/)
  await user.type(screen.getByRole('textbox', { name: 'Added weight' }), kg)
  await click(user, 'Done')
  await screen.findByRole('button', { name: `Added weight, ${kg} kg` })
}

/** Puts an Exercise in the Session once more, and lands on it. */
async function addExerciseAgain(user: UserEvent, name: string) {
  await click(user, 'All exercises')
  await click(user, 'Add exercise')
  const sheet = screen.getByRole('dialog', { name: 'Add exercise' })
  await user.click(within(sheet).getByRole('button', { name }))
  await screen.findByRole('img', { name: 'Exercise 2 of 2' })
}

/** Logs one Set of the Exercise on screen. */
async function logOne(user: UserEvent, value: number) {
  const number = screen.getByRole('textbox', { name: /^(Reps|Seconds)$/ })
  await user.clear(number)
  await user.type(number, String(value))
  await click(user, 'Log set')
}

/** Starts "Training" on a day of March 2026 and logs these values for its first Exercise. */
async function train(
  user: UserEvent,
  day: number,
  exercise: string,
  values: number[],
  { step, addedWeight }: { step?: string; addedWeight?: string } = {},
) {
  vi.setSystemTime(new Date(2026, 2, day, 10))
  await tab(user, 'Home')
  await user.click(await screen.findByRole('button', { name: 'Start Training' }))
  await heading(exercise)
  if (step) await pickStep(user, step)
  if (addedWeight) await addWeight(user, addedWeight)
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
    await user.click(await screen.findByRole('link', { name: /^Pull-up/ }))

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

/** A Routine "Training" of one Exercise with the Progression ladder Tuck, Straddle. */
async function makeLadderRoutine(user: UserEvent) {
  await startRoutine(user, 'Training')
  await addNewExercise(user, 'Front lever', 'Seconds')
  await click(user, /^Front lever/)
  await click(user, 'Progression steps')
  const ladder = screen.getByRole('dialog', { name: 'Progression steps' })
  for (const step of ['Tuck', 'Straddle']) {
    await user.type(within(ladder).getByRole('textbox', { name: 'New step' }), `${step}{Enter}`)
    await within(ladder).findByRole('row', { name: step })
  }
  await user.click(within(ladder).getByRole('button', { name: 'Close' }))
  await click(user, 'Done')
  await saveRoutine(user)
  await screen.findByRole('button', { name: 'Start Training' })
}

async function openProgress(user: UserEvent, exercise: string) {
  await tab(user, 'Progress')
  await user.click(await screen.findByRole('link', { name: new RegExp(exercise) }))
  await heading(exercise)
}

const best = () => screen.getByText(/^Best/).parentElement?.textContent
describe('Added weight in Progress', () => {
  it('gets a second chart and a column in the table', async () => {
    const { user } = renderApp('/')
    await makeRoutine(user, [['Pull-up', 'Reps']])
    await train(user, 2, 'Pull-up', [8])
    await train(user, 4, 'Pull-up', [6], { addedWeight: '7.5' })
    await openProgress(user, 'Pull-up')

    const weight = await chart('Pull-up, Added weight per Session')
    expect(weight.textContent).toContain('2 Mar 2026')
    expect(weight.textContent).toContain('4 Mar 2026')
    // The best Set counts reps alone.
    expect(best()).toBe('Best8 reps')

    await click(user, 'Show table')
    expect(rows()).toEqual([
      'Date | Reps | Added weight (kg)',
      'Wed, 4 Mar 2026 | 6 | 7.5',
      'Mon, 2 Mar 2026 | 8 | 0',
    ])
  })

  it('has no chart and no column when none was used', async () => {
    const { user } = renderApp('/')
    await makeRoutine(user, [['Pull-up', 'Reps']])
    await train(user, 2, 'Pull-up', [8])
    await openProgress(user, 'Pull-up')

    await chart('Pull-up, best Set per Session')
    expect(screen.getAllByRole('figure')).toHaveLength(1)
    await click(user, 'Show table')
    expect(rows()).toEqual(['Date | Reps', 'Mon, 2 Mar 2026 | 8'])
  })
})

describe('Progression steps in Progress', () => {
  it('names the step at every change of step', async () => {
    const { user } = renderApp('/')
    await makeLadderRoutine(user)
    await train(user, 2, 'Front lever', [20])
    await train(user, 4, 'Front lever', [25])
    await train(user, 6, 'Front lever', [8], { step: 'Straddle' })
    await train(user, 9, 'Front lever', [10])
    await train(user, 11, 'Front lever', [30], { step: 'Tuck' })
    await train(user, 13, 'Front lever', [31])
    await openProgress(user, 'Front lever')

    const line = await chart('Front lever, best Set per Session')
    expect(within(line).getAllByText('Tuck')).toHaveLength(2)
    expect(within(line).getAllByText('Straddle')).toHaveLength(1)
  })

  it('takes the best Set on the current step alone', async () => {
    const { user } = renderApp('/')
    await makeLadderRoutine(user)
    await train(user, 2, 'Front lever', [25])
    await train(user, 4, 'Front lever', [12], { step: 'Straddle' })
    await train(user, 6, 'Front lever', [9])
    await openProgress(user, 'Front lever')

    expect(best()).toBe('Best on Straddle12 s')
    await click(user, 'Show table')
    expect(rows()).toEqual([
      'Date | Step | Seconds',
      'Fri, 6 Mar 2026 | Straddle | 9',
      'Wed, 4 Mar 2026 | Straddle | 12',
      'Mon, 2 Mar 2026 | Tuck | 25',
    ])
  })

  it('follows the hardest step of a Session that did two', async () => {
    const { user } = renderApp('/')
    await makeLadderRoutine(user)
    await train(user, 2, 'Front lever', [25])
    // The same Exercise once more in the Session: an easier warm-up and then the harder step.
    vi.setSystemTime(new Date(2026, 2, 4, 10))
    await tab(user, 'Home')
    await user.click(await screen.findByRole('button', { name: 'Start Training' }))
    await heading('Front lever')
    await addExerciseAgain(user, 'Front lever')
    await pickStep(user, 'Straddle')
    await logOne(user, 8)
    await screen.findByRole('img', { name: 'Exercise 1 of 2' })
    await logOne(user, 30)
    await screen.findByRole('button', { name: /^Set 1, 30 / })
    await openProgress(user, 'Front lever')

    // The warm-up is on another step than the current one.
    expect(best()).toBe('Best on Straddle8 s')
    await click(user, 'Show table')
    expect(rows()).toEqual([
      'Date | Step | Seconds',
      'Wed, 4 Mar 2026 | Straddle | 8',
      'Mon, 2 Mar 2026 | Tuck | 25',
    ])
  })

  it('counts the heaviest Added weight of a Session, also beside a better Set without', async () => {
    const { user } = renderApp('/')
    await makeRoutine(user, [['Pull-up', 'Reps']])
    vi.setSystemTime(new Date(2026, 2, 2, 10))
    await tab(user, 'Home')
    await user.click(await screen.findByRole('button', { name: 'Start Training' }))
    await heading('Pull-up')
    await addExerciseAgain(user, 'Pull-up')
    await addWeight(user, '20')
    await logOne(user, 5)
    await screen.findByRole('img', { name: 'Exercise 1 of 2' })
    await logOne(user, 8)
    await screen.findByRole('button', { name: /^Set 1, 8 / })
    await openProgress(user, 'Pull-up')

    await click(user, 'Show table')
    expect(rows()).toEqual(['Date | Reps | Added weight (kg)', 'Mon, 2 Mar 2026 | 8 | 20'])
  })
})
