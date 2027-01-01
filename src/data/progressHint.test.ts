import { describe, expect, it } from 'vitest'
import type { Exercise } from './exercises.ts'
import { progressHint } from './progressHint.ts'
import type { Range } from './routines.ts'
import type { LoggedSet, Session } from './sessions.ts'

const record = (id: string, time: number) => ({
  id,
  createdAt: time,
  updatedAt: time,
  deletedAt: null,
})

const ladder = [
  { id: 'tuck', name: 'Tuck' },
  { id: 'adv', name: 'Advanced tuck' },
]
const exercise = (fields: Partial<Exercise> = {}): Exercise => ({
  ...record('row', 0),
  name: 'Row',
  measureType: 'reps',
  ...fields,
})

/** Local time in March 2026. A day past the end runs on into April. */
const on = (day: number, hour = 12, minute = 0) => new Date(2026, 2, day, hour, minute).getTime()

interface Done {
  /** Per place, `null` for a skipped Set. */
  values: (number | null)[]
  range?: Range
  planned?: Range
  step?: string
  addedWeight?: number
  rpe?: number
  /** Without a Prescription. */
  added?: boolean
}

const eight: Range = { min: 8, max: 12 }

/** One Session with the Exercise done once, or more often. */
function session(
  time: number,
  done: Done | Done[],
  fields: Partial<Session> = {},
  exerciseId = 'row',
): Session {
  const all = [done].flat()
  const id = `${time}-${exerciseId}`
  return {
    ...record(id, time),
    startedAt: time,
    note: '',
    routineId: null,
    prescriptions: all.flatMap((each, index) =>
      each.added
        ? []
        : [
            {
              id: `p${index}`,
              exerciseId,
              sets: each.planned ?? { min: each.values.length, max: each.values.length },
              amount: each.range ?? eight,
            },
          ],
    ),
    exercises: all.map((each, index) => ({
      id: `${id}-${index}`,
      exerciseId,
      ...(!each.added && { prescriptionId: `p${index}` }),
      sets: each.values.map((value): LoggedSet | null =>
        value === null ? null : { measureType: 'reps', value },
      ),
      ...(each.step !== undefined && { step: each.step }),
      ...(each.addedWeight !== undefined && { addedWeight: each.addedWeight }),
      ...(each.rpe !== undefined && { rpe: each.rpe }),
    })),
    ...fields,
  }
}

const hint = (sessions: Session[], options: Partial<Parameters<typeof progressHint>[0]> = {}) =>
  progressHint({
    sessions,
    exercise: exercise(),
    range: eight,
    on: {},
    now: on(10),
    ...options,
  })

/** Two Sessions, a few days before "now", each with these values. */
const twice = (values: (number | null)[], done: Partial<Done> = {}) => [
  session(on(2), { values, ...done }),
  session(on(5), { values, ...done }),
]

describe('reaching the range', () => {
  const table: [Range, number, number][] = [
    [{ min: 8, max: 12 }, 12, 10],
    [{ min: 3, max: 10 }, 10, 7],
    [{ min: 10, max: 15 }, 15, 13],
    [{ min: 1, max: 5 }, 5, 3],
    [{ min: 5, max: 5 }, 5, 5],
  ]

  it.each(table)('near the top of %o: one Set of %i, the others %i', (range, top, others) => {
    const of = (values: number[]) => hint(twice(values, { range }), { range })?.direction
    expect(of([top, others, others])).toBe('up')
    expect(of([others, others, top])).toBe('up')
    expect(of([top, others - 1, top])).not.toBe('up')
    expect(of([top - 1, top - 1, top - 1])).not.toBe('up')
  })

  it.each(table)('every Set at the top of %o', (range, top) => {
    const of = (values: number[]) =>
      hint(twice(values, { range }), { range, choice: 'everySet' })?.direction
    expect(of([top, top, top])).toBe('up')
    expect(of([top + 1, top, top])).toBe('up')
    expect(of([top, top, top - 1])).not.toBe('up')
  })

  it('needs both of the last 2 Sessions', () => {
    expect(hint([session(on(5), { values: [12, 12] })])).toBeUndefined()
    expect(
      hint([session(on(2), { values: [9, 9] }), session(on(5), { values: [12, 12] })]),
    ).toBeUndefined()
    expect(hint([session(on(1), { values: [9, 9] }), ...twice([12, 12])])?.direction).toBe('up')
  })

  it('needs every planned Set, and leaves out extra ones', () => {
    const planned = { min: 3, max: 4 }
    expect(hint(twice([12, 12, null, 12], { planned }))).toBeUndefined()
    expect(hint(twice([12, 12, 12, 2], { planned }))?.direction).toBe('up')
    expect(hint(twice([12, 12], { planned }))).toBeUndefined()
  })

  it('looks at the same range only, from any Routine', () => {
    const other = session(on(7), { values: [1, 1], range: { min: 1, max: 5 } })
    expect(hint([...twice([12, 12]), other])?.direction).toBe('up')
    expect(hint([...twice([12, 12]), other], { range: { min: 10, max: 15 } })).toBeUndefined()
  })

  it('needs both when the Exercise comes twice with the range', () => {
    const both = (second: number) => [
      session(on(2), [{ values: [12] }, { values: [12] }]),
      session(on(5), [{ values: [12] }, { values: [second] }]),
    ]
    expect(hint(both(12))?.direction).toBe('up')
    expect(hint(both(9))).toBeUndefined()
  })

  it('needs both Sessions on the step and Added weight the next Set is done on', () => {
    const sessions = twice([12, 12], { step: 'tuck', addedWeight: 5 })
    const withLadder = { exercise: exercise({ ladder }) }
    expect(hint(sessions, { ...withLadder, on: { step: 'tuck', addedWeight: 5 } })).toBeDefined()
    expect(hint(sessions, { ...withLadder, on: { step: 'adv', addedWeight: 5 } })).toBeUndefined()
    expect(hint(sessions, { ...withLadder, on: { step: 'tuck' } })).toBeUndefined()
    const mixed = [
      session(on(2), { values: [12], step: 'tuck' }),
      session(on(5), { values: [12], step: 'adv' }),
    ]
    expect(hint(mixed, { ...withLadder, on: { step: 'adv' } })).toBeUndefined()
  })

  it('says what was done, the older Session first', () => {
    const sessions = [
      session(on(5), { values: [12, 12, 11] }),
      session(on(2), { values: [12, 11, 10] }),
    ]
    expect(hint(sessions)?.done).toEqual([
      [12, 11, 10],
      [12, 12, 11],
    ])
  })
})

describe('what it suggests', () => {
  const up = (done: Partial<Done>, fields: Partial<Exercise> = {}) =>
    hint(twice([12, 12], done), {
      exercise: exercise(fields),
      on: {
        ...(done.step !== undefined && { step: done.step }),
        ...(done.addedWeight !== undefined && { addedWeight: done.addedWeight }),
      },
    })?.to

  it('is the first that fits: more weight, the next step, adding weight, or only harder', () => {
    expect(up({ step: 'tuck', addedWeight: 10 }, { ladder })).toEqual({ addedWeight: 12.5 })
    expect(up({ addedWeight: 10 }, { weightIncrement: 1 })).toEqual({ addedWeight: 11 })
    expect(up({ step: 'tuck' }, { ladder })).toEqual({ step: ladder[1] })
    expect(up({ step: 'adv' }, { ladder })).toEqual({ addedWeight: 2.5 })
    expect(up({})).toEqual({ addedWeight: 2.5 })
    expect(up({}, { noAddedWeight: true })).toBeUndefined()
    expect(hint(twice([12, 12]), { exercise: exercise({ noAddedWeight: true }) })).toMatchObject({
      direction: 'up',
    })
  })

  it('goes easier with less weight, then the step before, and otherwise not at all', () => {
    const easier = (done: Partial<Done>, fields: Partial<Exercise> = {}) =>
      hint(twice([7, 7], done), {
        exercise: exercise(fields),
        on: {
          ...(done.step !== undefined && { step: done.step }),
          ...(done.addedWeight !== undefined && { addedWeight: done.addedWeight }),
        },
      })
    expect(easier({ addedWeight: 10, step: 'adv' }, { ladder })).toMatchObject({
      direction: 'easier',
      to: { addedWeight: 7.5 },
    })
    expect(easier({ addedWeight: 2 })?.to).toEqual({ addedWeight: 0 })
    expect(easier({ step: 'adv' }, { ladder })?.to).toEqual({ step: ladder[0] })
    expect(easier({ step: 'tuck' }, { ladder })).toBeUndefined()
    expect(easier({})).toBeUndefined()
  })

  it('goes easier only with a planned Set below the range in each of the last 2', () => {
    const easier = (first: (number | null)[], second: (number | null)[]) =>
      hint(
        [
          session(on(2), { values: first, addedWeight: 5 }),
          session(on(5), { values: second, addedWeight: 5 }),
        ],
        { on: { addedWeight: 5 } },
      )?.direction
    expect(easier([7, 9], [9, 7])).toBe('easier')
    expect(easier([7, 9], [9, 8])).toBeUndefined()
    // A skipped Set is not below the range.
    expect(easier([7, 9], [9, null])).toBeUndefined()
  })
})

describe('what does not count', () => {
  it('is the RPE', () => {
    expect(hint(twice([12, 12], { rpe: 10 }))?.direction).toBe('up')
  })

  it('is a Session of a Deload week', () => {
    const deload = session(on(7), { values: [1, 1] }, { deload: true })
    expect(hint([...twice([12, 12]), deload])?.direction).toBe('up')
    expect(hint(twice([12, 12]), { deload: true })).toBeUndefined()
    const one = [session(on(5), { values: [12] }), { ...deload }]
    expect(hint(one)).toBeUndefined()
  })

  it('is an Exercise without a Prescription', () => {
    const added = session(on(7), { values: [1, 1], added: true })
    expect(hint([...twice([12, 12]), added])?.direction).toBe('up')
  })

  it('is a deleted Session, or one that is not earlier', () => {
    const [first, second] = twice([12, 12])
    expect(hint([first!, { ...second!, deletedAt: on(6) }])).toBeUndefined()
    expect(hint([first!, second!], { now: on(5) })).toBeUndefined()
  })
})

describe('turned off', () => {
  it('gives no hint with the choice off, or with the switch off', () => {
    expect(hint(twice([12, 12]), { choice: 'off' })).toBeUndefined()
    expect(hint(twice([12, 12]), { enabled: false })).toBeUndefined()
  })
})

describe('after a break in the Exercise', () => {
  const upAt = (now: number, more: Session[] = []) =>
    hint([...twice([12, 12]), ...more], { now })?.direction

  it('still says to go up on day 14, not on day 15', () => {
    // The latest is Thursday 5 March.
    expect(upAt(on(19, 23, 59))).toBe('up')
    expect(upAt(on(20, 0, 0))).toBeUndefined()
  })

  it.each([
    // Across the clock going forward on 29 March, and back on 25 October.
    [new Date(2026, 2, 20), new Date(2026, 3, 3, 23, 59), new Date(2026, 3, 4)],
    [new Date(2026, 9, 15), new Date(2026, 9, 29, 23, 59), new Date(2026, 9, 30)],
  ])('counts calendar days across a clock change, from %o', (latest, fourteen, fifteen) => {
    const sessions = [
      session(latest.getTime() - 3 * 86_400_000, { values: [12] }),
      session(latest.getTime(), { values: [12] }),
    ]
    expect(hint(sessions, { now: fourteen.getTime() })?.direction).toBe('up')
    expect(hint(sessions, { now: fifteen.getTime() })).toBeUndefined()
  })

  it('counts any use of the Exercise, also in a Deload week', () => {
    const deload = session(on(16), { values: [8] }, { deload: true })
    expect(upAt(on(30), [deload])).toBe('up')
    const other = session(on(16), { values: [3], range: { min: 1, max: 5 } })
    expect(upAt(on(30), [other])).toBe('up')
  })

  it('says it again once it was reached after the break', () => {
    const after = session(on(25), { values: [12, 12] })
    expect(hint([...twice([12, 12]), after], { now: on(27) })?.direction).toBe('up')
    // Another range does not reach this one.
    const other = session(on(25), { values: [3], range: { min: 1, max: 5 } })
    expect(upAt(on(27), [other])).toBeUndefined()
  })

  it('still says to go easier', () => {
    const sessions = twice([7, 7], { addedWeight: 5 })
    expect(hint(sessions, { on: { addedWeight: 5 }, now: on(30) })?.direction).toBe('easier')
  })
})
