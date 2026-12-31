import { describe, expect, it } from 'vitest'
import type { Exercise } from './exercises.ts'
import { progressFrom } from './progress.ts'
import type { Range } from './routines.ts'
import type { Session } from './sessions.ts'

const exercise: Exercise = {
  id: 'row',
  createdAt: 0,
  updatedAt: 0,
  deletedAt: null,
  name: 'Row',
  measureType: 'reps',
  ladder: [
    { id: 'tuck', name: 'Tuck' },
    { id: 'straddle', name: 'Straddle' },
  ],
}

const heavy = { min: 1, max: 5 }
const light = { min: 8, max: 12 }

interface Done {
  value: number
  /** Left out for an Exercise the Session did not begin with. */
  range?: Range
  step?: string
}

/** A Session on that day, with one Set of each of these. */
function session(day: number, done: Done[], deload?: boolean): Session {
  return {
    id: `day-${day}`,
    createdAt: day,
    updatedAt: day,
    deletedAt: null,
    startedAt: day,
    note: '',
    routineId: null,
    deload,
    prescriptions: done.flatMap(({ range }, index) =>
      range
        ? [{ id: `p${index}`, exerciseId: 'row', sets: { min: 1, max: 1 }, amount: range }]
        : [],
    ),
    exercises: done.map(({ value, range, step }, index) => ({
      id: `e${index}`,
      exerciseId: 'row',
      prescriptionId: range && `p${index}`,
      sets: [{ measureType: 'reps', value }],
      step,
    })),
  } as Session
}

/** The progress of the Exercise after these Sessions, given oldest first. */
const progressOf = (...sessions: Session[]) => progressFrom([exercise], sessions)[0]!

const values = (results: { value: number }[]) => results.map((result) => result.value)

describe('a Deload week', () => {
  it('is passed over by the latest result and the current step, but counts for the best', () => {
    const { latest, best, results } = progressOf(
      session(1, [{ value: 9, step: 'straddle' }]),
      session(2, [{ value: 11, step: 'straddle' }], true),
      session(3, [{ value: 20, step: 'tuck' }], true),
    )

    expect([latest.value, latest.step?.name]).toEqual([9, 'Straddle'])
    expect([best.value, best.step?.name]).toEqual([11, 'Straddle'])
    expect(results.map((result) => result.deload ?? false)).toEqual([false, true, true])
  })

  it('gives the latest result when there is nothing else', () => {
    const { latest, best } = progressOf(session(1, [{ value: 4 }], true))

    expect([latest.value, best.value]).toEqual([4, 4])
  })
})

describe('ranges', () => {
  it('are none with a single one, also beside results without a range', () => {
    const { ranges } = progressOf(
      session(1, [{ value: 4, range: heavy }]),
      session(2, [{ value: 6 }]),
    )

    expect(ranges).toEqual([])
  })

  it('come the last trained one first, each with its own results, best and latest', () => {
    const { results, ranges } = progressOf(
      session(1, [{ value: 10, range: light }]),
      session(2, [{ value: 4, range: heavy }]),
      session(3, [{ value: 30 }]),
      session(4, [{ value: 12, range: { min: 8, max: 12 } }]),
      session(5, [{ value: 5, range: heavy }]),
    )

    expect(values(results)).toEqual([10, 4, 30, 12, 5])
    expect(
      ranges.map(({ range, results, best, latest }) => ({
        range,
        results: values(results),
        best: best.value,
        latest: latest.value,
      })),
    ).toEqual([
      { range: heavy, results: [4, 5], best: 5, latest: 5 },
      { range: light, results: [10, 12], best: 12, latest: 12 },
    ])
  })

  it('keep the two uses in one Session apart, the later one counting as trained last', () => {
    const { results, ranges } = progressOf(
      session(1, [
        { value: 3, range: heavy, step: 'straddle' },
        { value: 11, range: light, step: 'tuck' },
      ]),
    )

    // Together it is one result, on the harder step.
    expect(values(results)).toEqual([3])
    expect(ranges.map(({ range, results }) => [range.max, values(results)])).toEqual([
      [12, [11]],
      [5, [3]],
    ])
  })

  it('leave out what no Set was logged for', () => {
    const skipped = session(2, [{ value: 4, range: heavy }])
    skipped.exercises[0]!.sets = [null]

    expect(progressOf(session(1, [{ value: 10, range: light }]), skipped).ranges).toEqual([])
  })
})
