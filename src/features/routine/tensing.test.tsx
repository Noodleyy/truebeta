import { screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { createExercise } from '../../data/exercises.ts'
import { createRoutine, type Prescription } from '../../data/routines.ts'
import { markAsPancake, markAsStretch } from '../../test/pancake.ts'
import { renderApp } from '../../test/renderApp.tsx'
import { storedData } from '../../test/storedData.ts'

const dialog = (name: string) => within(screen.getByRole('dialog', { name }))
const row = (name: string) =>
  within(screen.getByRole('list', { name: 'Exercises' })).getByRole('button', {
    name: new RegExp(`^${name}`),
  })

/** A saved Routine with one Exercise with Reps, opened, with the sheet of that Exercise. */
async function openPrescription({
  pancake = true,
  stretch,
  ...planned
}: Partial<Prescription> & { pancake?: boolean; stretch?: string } = {}) {
  const exercise = await createExercise({ name: 'Hang', measureType: 'reps' })
  if (stretch) await markAsStretch(exercise.id, stretch)
  const routine = await createRoutine({
    name: 'Legs',
    icon: 'flexibility',
    colour: 1,
    prescriptions: [
      {
        id: 'p',
        exerciseId: exercise.id,
        sets: { min: 3, max: 3 },
        amount: { min: 3, max: 3 },
        ...planned,
      },
    ],
  })
  if (pancake) await markAsPancake(routine.id)
  const app = renderApp(`/routines/${routine.id}`)
  await app.user.click(await screen.findByRole('button', { name: /^Hang/ }))
  await screen.findByRole('dialog', { name: 'Hang' })
  return app
}

const saved = async (user: UserEvent) => {
  await user.click(dialog('Hang').getByRole('button', { name: 'Done' }))
  await user.click(screen.getByRole('button', { name: 'Save routine' }))
  await screen.findByRole('link', { name: 'Legs' })
  return (await storedData()).routines[0]!.prescriptions[0]!
}

const choice = (name: string) => dialog('Hang').queryByRole('radio', { name })

describe('Tense and relax in the Routine editor', () => {
  it('takes the place of the tempo, with numbers that the athlete changes', async () => {
    const { user } = await openPrescription({ tempo: '3010' })

    await user.click(choice('Tense and relax')!)
    expect(dialog('Hang').queryByRole('textbox', { name: 'Tempo' })).toBeNull()
    await user.click(dialog('Hang').getByRole('button', { name: 'Increase tense seconds' }))
    await user.click(dialog('Hang').getByRole('button', { name: 'Decrease relax seconds' }))
    await user.click(dialog('Hang').getByRole('button', { name: 'Done' }))
    expect(row('Hang').textContent).toContain('3 × 3 reps · 6 s tense, 4 s relax')

    await user.click(screen.getByRole('button', { name: 'Save routine' }))
    await screen.findByRole('link', { name: 'Legs' })
    const stored = (await storedData()).routines[0]!.prescriptions[0]!
    expect(stored.tensing).toEqual({ tense: 6, relax: 4 })
    expect(stored.tempo).toBeUndefined()
  })

  it('gives way to a tempo again', async () => {
    const { user } = await openPrescription({ tensing: { tense: 5, relax: 5 } })

    await user.click(choice('Tempo')!)
    await user.type(dialog('Hang').getByRole('textbox', { name: 'Tempo' }), '3010')

    const stored = await saved(user)
    expect(stored.tempo).toBe('3010')
    expect(stored.tensing).toBeUndefined()
  })

  it.each([
    ['pancake-hang', 'pull'],
    ['straight-arm-lifts', 'lift'],
    ['pancake-good-morning', 'tense'],
  ])('calls the tensing of %s "%s"', async (stretch, word) => {
    await openPrescription({ stretch, tensing: { tense: 5, relax: 5 } })

    expect(dialog('Hang').getByRole('button', { name: `Increase ${word} seconds` })).toBeDefined()
    expect(row('Hang').textContent).toContain(`5 s ${word}, 5 s relax`)
  })

  it('keeps both numbers from 1 to 60', async () => {
    const { user } = await openPrescription({ tensing: { tense: 60, relax: 1 } })

    await user.click(dialog('Hang').getByRole('button', { name: 'Increase tense seconds' }))
    await user.click(dialog('Hang').getByRole('button', { name: 'Decrease relax seconds' }))

    expect((await saved(user)).tensing).toEqual({ tense: 60, relax: 1 })
  })

  it('is not offered in another Routine', async () => {
    await openPrescription({ pancake: false })

    expect(choice('Tense and relax')).toBeNull()
    expect(choice('Tempo')).toBeNull()
    expect(dialog('Hang').getByRole('textbox', { name: 'Tempo' })).toBeDefined()
  })

  it('is offered in another Routine where a Prescription has the numbers', async () => {
    await openPrescription({ pancake: false, tensing: { tense: 5, relax: 5 } })

    expect(choice('Tense and relax')).toHaveProperty('checked', true)
  })

  /** Swaps the Exercise of the open sheet for a new one. */
  async function swapForNew(user: UserEvent, name: string, measure: 'Reps' | 'Seconds') {
    await user.click(dialog('Hang').getByRole('button', { name: 'Swap Hang' }))
    const list = dialog('Swap Hang')
    await user.type(list.getByRole('textbox', { name: 'New exercise' }), name)
    await user.click(list.getByRole('radio', { name: measure }))
    await user.click(list.getByRole('button', { name: 'Create exercise' }))
    await screen.findByRole('dialog', { name })
    await user.click(dialog(name).getByRole('button', { name: 'Done' }))
  }

  it.each([
    ['Reps', '3 × 3 reps · 5 s tense, 5 s relax'],
    ['Seconds', '3 × 10 s'],
  ] as const)('goes along to a swapped Exercise with %s only', async (measure, dose) => {
    const { user } = await openPrescription({
      stretch: 'pancake-hang',
      tensing: { tense: 5, relax: 5 },
    })

    await swapForNew(user, 'Other', measure)

    await waitFor(() => expect(row('Other').textContent).toBe(`Other${dose}`))
  })
})

describe('Tensing and relaxing while logging', () => {
  it('reads with the word of the stretch', async () => {
    const { user } = await openPrescription({
      stretch: 'pancake-hang',
      tensing: { tense: 5, relax: 5 },
    })
    await user.click(dialog('Hang').getByRole('button', { name: 'Close' }))
    await user.click(screen.getByRole('link', { name: 'Back' }))

    await user.click(await screen.findByRole('button', { name: 'Start Legs' }))

    expect(await screen.findByText('3 × 3 reps · 5 s pull, 5 s relax')).toBeDefined()
  })
})
