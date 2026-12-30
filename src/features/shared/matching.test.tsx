import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Exercise } from '../../data/exercises.ts'
import type { Routine } from '../../data/routines.ts'
import { makeShareLink } from '../../data/shareLink.ts'
import { renderApp } from '../../test/renderApp.tsx'
import { storedData, storeExercises } from '../../test/storedData.ts'

const stamp = { createdAt: 1, updatedAt: 1, deletedAt: null }

const exercise = (id: string, name: string, fields: Partial<Exercise> = {}): Exercise => ({
  ...stamp,
  id,
  name,
  measureType: 'reps',
  ...fields,
})

const ladder = (...names: string[]) => names.map((name) => ({ id: name, name }))

/** The sender's. */
const theirs = [
  exercise('lever', 'Front lever', {
    measureType: 'seconds',
    ladder: ladder('Tuck', 'Advanced tuck', 'Straddle'),
  }),
  exercise('pull', 'Pull-up'),
  exercise('plank', 'Plank', { measureType: 'seconds' }),
  exercise('dip', 'Dip', { ladder: ladder('Band', 'Strict') }),
]

const dose = { sets: { min: 3, max: 3 }, amount: { min: 5, max: 5 } }

const pullDay: Routine = {
  ...stamp,
  id: 'routine',
  name: 'Pull day',
  icon: 'power',
  colour: 2,
  prescriptions: [
    { id: '1', exerciseId: 'lever', ...dose, step: { from: 'Advanced tuck', to: 'Straddle' } },
    { id: '2', exerciseId: 'pull', ...dose, addedWeight: { min: 5, max: 5 } },
    { id: '3', exerciseId: 'plank', ...dose },
    { id: '4', exerciseId: 'dip', ...dose },
    { id: '5', exerciseId: 'lever', ...dose },
  ],
}

async function open() {
  const { url } = await makeShareLink('/shared', pullDay, theirs, 7, new Date())
  const app = renderApp(url)
  await screen.findByRole('heading', { level: 2, name: 'Pull day' })
  return app
}

/** The lines of each Exercise in the list. */
const rows = () =>
  within(screen.getByRole('list', { name: 'Exercises' }))
    .getAllByRole('listitem')
    .map((row) => [...row.children].map((line) => line.textContent))

describe('A Shared Routine with Exercises that the receiver has', () => {
  it('says beforehand what is stored afterwards', async () => {
    await storeExercises([
      exercise('my-lever', 'front lever', {
        measureType: 'seconds',
        archived: true,
        ladder: ladder('Tuck'),
      }),
      exercise('my-pull', 'Pull-up ', { noAddedWeight: true }),
      exercise('my-plank', 'Plank'),
    ])
    const { user } = await open()

    expect(rows()).toEqual([
      [
        'Front leverYours',
        '3 × 5 s · Advanced tuck–Straddle',
        'Comes back from Archived',
        'Adds the steps “Advanced tuck” and “Straddle” to your ladder',
      ],
      [
        'Pull-upYours',
        '3 × 5',
        '+5 kg',
        'You have added weight off, so its planned weight stays hidden',
      ],
      [
        'PlankNew',
        '3 × 5 s',
        'You have one in reps. This one is in seconds, so it is added separately',
      ],
      ['DipNew', '3 × 5', 'Ladder: Band → Strict'],
      ['Front leverYours', '3 × 5 s'],
    ])

    await user.click(screen.getByRole('button', { name: 'Add to my routines' }))
    await screen.findByRole('heading', { level: 1, name: 'Home' })

    const { exercises: stored, routines } = await storedData()
    const own = (id: string) => stored.find((each) => each.id === id)
    const byName = stored.map((each) => `${each.name} (${each.measureType})`).sort()
    expect(byName).toEqual([
      'Dip (reps)',
      'Plank (reps)',
      'Plank (seconds)',
      'Pull-up  (reps)',
      'front lever (seconds)',
    ])
    const lever = own('my-lever')!
    expect(lever.archived).toBe(false)
    expect(lever.ladder!.map((step) => step.name)).toEqual(['Tuck', 'Advanced tuck', 'Straddle'])
    expect(own('my-pull')).toMatchObject({ noAddedWeight: true, updatedAt: 1 })
    const [added] = routines
    expect(added!.prescriptions.map((each) => each.exerciseId)).toEqual([
      'my-lever',
      'my-pull',
      stored.find((each) => each.name === 'Plank' && each.measureType === 'seconds')!.id,
      stored.find((each) => each.name === 'Dip')!.id,
      'my-lever',
    ])
    expect(added!.prescriptions[1]!.addedWeight).toEqual({ min: 5, max: 5 })
  })

  it('says that a ladder of one step is added', async () => {
    await storeExercises([
      exercise('my-dip', 'Dip', { ladder: ladder('Band') }),
      exercise('my-lever', 'Front lever', {
        measureType: 'seconds',
        ladder: ladder('Tuck', 'Straddle'),
      }),
    ])

    await open()

    expect(rows()[0]).toContain('Adds the step “Advanced tuck” to your ladder')
    expect(rows()[3]).toEqual(['DipYours', '3 × 5'])
  })

  it('has no tags without data on this device', async () => {
    await open()

    expect(screen.queryByText('Yours')).toBeNull()
    expect(screen.queryByText('New')).toBeNull()
    expect(rows()[3]).toEqual(['Dip', '3 × 5', 'Ladder: Band → Strict'])
  })
})
