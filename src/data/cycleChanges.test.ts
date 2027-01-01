import { describe, expect, it } from 'vitest'
import {
  at,
  hypertrophy,
  setClock,
  start,
  train,
  trainWeek,
  type TestPlan,
} from '../test/cycles.ts'
import { restoreSession } from './archive.ts'
import { cycleChanges, earlierCycles } from './cycleChanges.ts'
import { finishCycle, goToWeek, readCycleRecords, startCycle, stopCycle } from './cycles.ts'
import { db } from './db.ts'
import type { Exercise } from './exercises.ts'
import { newRecord } from './records.ts'
import type { Range } from './routines.ts'
import { deleteSession, logSet, setSessionStart, type Session } from './sessions.ts'

const exercise = (id: string, fields: Partial<Exercise> = {}): Exercise => ({
  ...newRecord<Exercise>({ name: id, measureType: 'reps' }),
  id,
  ...fields,
})

const hold = exercise('hold', {
  measureType: 'seconds',
  ladder: [
    { id: 'tuck', name: 'Tuck' },
    { id: 'advanced', name: 'Advanced tuck' },
  ],
})
const pullUp = exercise('pull-up')
const row = exercise('row')

interface Done {
  exercise: Exercise
  values: number[]
  range?: Range
  step?: string
  kg?: number
}

/** A Session of the Cycle, started on that day of January 2027. */
function session(day: number, week: number, done: Done[], fields: Partial<Session> = {}): Session {
  return {
    ...newRecord<Session>({
      startedAt: new Date(2027, 0, day, 12).getTime(),
      note: '',
      routineId: 'routine',
      cycleId: 'cycle',
      week,
      weekChoiceId: 'start',
      prescriptions: done.flatMap(({ exercise, range }, index) =>
        range
          ? [{ id: `p${index}`, exerciseId: exercise.id, sets: { min: 1, max: 1 }, amount: range }]
          : [],
      ),
      exercises: done.map(({ exercise, values, range, step, kg }, index) => ({
        id: crypto.randomUUID(),
        exerciseId: exercise.id,
        ...(range && { prescriptionId: `p${index}` }),
        sets: values.map((value) => ({ measureType: exercise.measureType, value })),
        ...(step && { step }),
        ...(kg && { addedWeight: kg }),
      })),
    }),
    ...fields,
  }
}

const heavy = { min: 1, max: 5 }
const light = { min: 8, max: 12 }

/** Each row as plain values: Exercise, range, and the best Set of the first and last week. */
function changes(sessions: Session[]) {
  return cycleChanges('cycle', sessions, [hold, pullUp, row]).map(
    ({ exercise, range, first, last }) => {
      const best = (set: typeof first) => [set.step?.name, set.addedWeight, set.value]
      return [exercise.name, range?.max, best(first), last && best(last)]
    },
  )
}

describe('what changed in a Cycle', () => {
  it('stands the best Set of the first week against that of the last one before the Deload week', () => {
    const sessions = [
      session(20, 6, [{ exercise: pullUp, values: [3], range: light }], { deload: true }),
      session(4, 1, [{ exercise: pullUp, values: [8, 9], range: light }]),
      session(11, 2, [{ exercise: pullUp, values: [15], range: light }]),
      session(18, 5, [{ exercise: pullUp, values: [10, 11], range: light }]),
    ]

    expect(changes(sessions)).toEqual([
      ['pull-up', 12, [undefined, undefined, 9], [undefined, undefined, 11]],
    ])
  })

  it('takes the hardest step, then the most weight, then the most reps or seconds', () => {
    const sessions = [
      session(4, 1, [{ exercise: hold, values: [8], step: 'tuck', range: heavy }]),
      session(5, 1, [{ exercise: hold, values: [20], step: 'tuck', range: heavy }]),
      session(11, 2, [{ exercise: hold, values: [30], step: 'tuck', range: heavy }]),
      session(12, 2, [{ exercise: hold, values: [5], step: 'advanced', range: heavy }]),
      session(4, 1, [{ exercise: pullUp, values: [12], kg: 5, range: light }]),
      session(4, 1, [{ exercise: pullUp, values: [8], kg: 10, range: light }]),
    ]

    expect(changes(sessions)).toEqual([
      ['hold', 5, ['Tuck', undefined, 20], ['Advanced tuck', undefined, 5]],
      ['pull-up', 12, [undefined, 10, 8], undefined],
    ])
  })

  it('has no second result for an Exercise done in one week only', () => {
    const sessions = [
      session(4, 1, [{ exercise: pullUp, values: [8], range: light }]),
      session(5, 1, [{ exercise: pullUp, values: [9], range: light }]),
    ]

    expect(changes(sessions)).toEqual([['pull-up', 12, [undefined, undefined, 9], undefined]])
  })

  it('goes by the order of time when weeks are skipped or repeated', () => {
    const sessions = [
      session(4, 3, [{ exercise: pullUp, values: [8], range: light }]),
      session(11, 5, [{ exercise: pullUp, values: [9], range: light }]),
      // Back to week 3: a new choice of a week, and a week of its own.
      session(18, 3, [{ exercise: pullUp, values: [10], range: light }], {
        weekChoiceId: 'again',
      }),
    ]

    expect(changes(sessions)).toEqual([
      ['pull-up', 12, [undefined, undefined, 8], [undefined, undefined, 10]],
    ])
  })

  it('has a row per Exercise and range, so a swapped Exercise and the new one each have one', () => {
    const sessions = [
      session(4, 1, [
        { exercise: pullUp, values: [4], range: heavy },
        { exercise: pullUp, values: [9], range: light },
      ]),
      session(11, 2, [
        { exercise: pullUp, values: [5], range: heavy },
        { exercise: row, values: [10], range: light },
      ]),
    ]

    expect(changes(sessions)).toEqual([
      ['pull-up', 5, [undefined, undefined, 4], [undefined, undefined, 5]],
      ['pull-up', 12, [undefined, undefined, 9], undefined],
      ['row', 12, [undefined, undefined, 10], undefined],
    ])
  })

  it('counts only logged Sets of Sessions of this Cycle that are not deleted', () => {
    const done = [{ exercise: pullUp, values: [8], range: light }]
    const sessions = [
      session(4, 1, done, { deletedAt: 1 }),
      session(5, 1, done, { cycleId: 'another' }),
      session(6, 1, [{ exercise: pullUp, values: [], range: light }]),
    ]

    expect(changes(sessions)).toEqual([])
  })

  it('keeps an Exercise added during a Session apart, without a range', () => {
    const sessions = [session(4, 1, [{ exercise: row, values: [8] }])]

    expect(changes(sessions)).toEqual([['row', undefined, [undefined, undefined, 8], undefined]])
  })
})

/** The Cycles as the page of the Plan lists them, each with the values of its one row. */
async function earlier(plan: TestPlan) {
  const cycles = earlierCycles(
    (await db.plans.get(plan.id))!,
    await readCycleRecords(),
    await db.exercises.toArray(),
  )
  return cycles.map(({ from, to, ended, week, changes }) => ({
    from,
    to,
    ended,
    week,
    values: changes.map(({ first, last }) => [first.value, last?.value]),
  }))
}

async function trainWith(routineId: string, value: number) {
  const session = await start(routineId)
  await logSet(session.id, session.exercises[0]!.id, 0, { measureType: 'reps', value })
  return session
}

describe('the earlier Cycles of a Plan', () => {
  it('lists the newest first, each with its dates and how it ended', async () => {
    setClock(at(4))
    const plan = await hypertrophy()
    const first = await startCycle(plan.id)
    await train(plan.routineIds[0]!)
    setClock(at(11))
    await goToWeek(first.id, 6)
    await train(plan.routineIds[0]!)
    await finishCycle(first.id)

    setClock(at(18))
    const second = await startCycle(plan.id)
    await goToWeek(second.id, 3)
    await train(plan.routineIds[0]!)
    await stopCycle(second.id)

    expect(await earlier(plan)).toEqual([
      { from: at(18), to: at(18), ended: 'stopped', week: 3, values: [[8, undefined]] },
      // The Deload week dates the Cycle, but does not count for what changed.
      { from: at(4), to: at(11), ended: 'finished', week: 6, values: [[8, undefined]] },
    ])
  })

  it('leaves out the running Cycle and one without a logged Set', async () => {
    const plan = await hypertrophy()
    const empty = await startCycle(plan.id)
    await start(plan.routineIds[0]!)
    await stopCycle(empty.id)
    setClock(at(11))
    await startCycle(plan.id)
    await trainWeek(plan)

    expect(await earlier(plan)).toEqual([])
  })

  it('is right again after deleting, undoing or editing a Session', async () => {
    setClock(at(4))
    const plan = await hypertrophy()
    const cycle = await startCycle(plan.id)
    await trainWith(plan.routineIds[0]!, 8)
    setClock(at(11))
    await goToWeek(cycle.id, 2)
    const later = await trainWith(plan.routineIds[0]!, 10)
    await stopCycle(cycle.id)
    const both = { from: at(4), to: at(11), values: [[8, 10]] }
    expect(await earlier(plan)).toMatchObject([both])

    await deleteSession(later.id)
    expect(await earlier(plan)).toMatchObject([{ to: at(4), values: [[8, undefined]] }])

    await restoreSession(later.id)
    expect(await earlier(plan)).toMatchObject([both])

    await logSet(later.id, later.exercises[0]!.id, 0, { measureType: 'reps', value: 12 })
    await setSessionStart(later.id, at(2))
    expect(await earlier(plan)).toMatchObject([{ from: at(2), to: at(4), values: [[12, 8]] }])
  })
})
