import { describe, expect, it, vi } from 'vitest'
import { db } from './db.ts'
import { putAway, restoreSession } from './archive.ts'
import { createExercise, setUsesAddedWeight } from './exercises.ts'
import {
  addSessionExercise,
  deleteSession,
  lastTimes,
  logSet,
  setAddedWeight,
  startSession,
  swapSessionExercise,
} from './sessions.ts'
import { rangeOf } from './lastTime.ts'
import type { Prescription, Routine } from './routines.ts'
import type { Session } from './sessions.ts'

const prescription = (exerciseId: string): Prescription => ({
  id: crypto.randomUUID(),
  exerciseId,
  sets: { min: 2, max: 2 },
  amount: { min: 5, max: 5 },
})

/** Starts a Session on that day of March, and logs these reps per Exercise on it. */
async function session(day: number, exercises: [exerciseId: string, reps: number[]][]) {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 2, day))
  const routine = {
    id: crypto.randomUUID(),
    prescriptions: exercises.map(([exerciseId]) => prescription(exerciseId)),
  } as Routine
  const started = await startSession(routine)
  for (const [each, [, reps]] of exercises.entries()) {
    for (const [index, value] of reps.entries()) {
      await logSet(started.id, started.exercises[each]!.id, index, { measureType: 'reps', value })
    }
  }
  return started
}

/** The reps of last time, per Exercise of the Session. */
async function reps(of: Awaited<ReturnType<typeof session>>) {
  const last = await lastTimes(of)
  return of.exercises.map((each) => (last.get(each.id)!.last?.sets ?? []).map((set) => set?.value))
}

describe('last time', () => {
  it('is the latest earlier Session with the Exercise, whichever Routine it came from', async () => {
    await session(1, [['pull-up', [3]]])
    await session(2, [['pull-up', [4]]])
    await session(3, [['plank', [9]]])
    const current = await session(4, [['pull-up', []]])
    await session(5, [['pull-up', [12]]])

    expect(await reps(current)).toEqual([[4, undefined]])
  })

  it('passes over deleted Sessions and Sessions that did nothing of the Exercise', async () => {
    await session(1, [['pull-up', [3]]])
    const deleted = await session(2, [['pull-up', [4]]])
    await db.sessions.update(deleted.id, { deletedAt: Date.now() })
    await session(3, [
      ['pull-up', []],
      ['plank', [9]],
    ])
    const current = await session(4, [['pull-up', []]])

    expect(await reps(current)).toEqual([[3, undefined]])
  })

  it('pairs an Exercise that is done twice by its turn', async () => {
    await session(1, [
      ['pull-up', [3]],
      ['pull-up', [7]],
    ])
    const current = await session(2, [
      ['pull-up', []],
      ['pull-up', []],
      ['pull-up', []],
    ])

    expect(await reps(current)).toEqual([
      [3, undefined],
      [7, undefined],
      [7, undefined],
    ])
  })

  it('is empty without an earlier Session', async () => {
    const current = await session(1, [['pull-up', []]])

    expect(await reps(current)).toEqual([[]])
  })
})

describe('a deleted Session', () => {
  it('comes back with an Exercise that was deleted since, as Archived', async () => {
    const exercise = await createExercise({ name: 'Pull-up', measureType: 'reps' })
    const { id } = await session(1, [[exercise.id, [3]]])
    await deleteSession(id)
    await putAway('exercise', exercise.id, exercise.name)

    await restoreSession(id)

    expect(await db.exercises.get(exercise.id)).toMatchObject({ deletedAt: null, archived: true })
  })

  it('is kept as a tombstone, and can come back as it was', async () => {
    const { id } = await session(1, [['pull-up', [3]]])
    const before = await db.sessions.get(id)

    await deleteSession(id)
    const tombstone = await db.sessions.get(id)
    expect(tombstone).toMatchObject({ exercises: before!.exercises })
    expect(tombstone!.deletedAt).toEqual(expect.any(Number))

    await restoreSession(id)
    expect(await db.sessions.get(id)).toMatchObject({ ...before, deletedAt: null })
  })
})

describe('a new Session exercise of an Exercise that does not use Added weight', () => {
  /** A Pull-up last done with 10 kg, and planned with 5 kg. */
  async function weightedPullUp() {
    const { id } = await createExercise({ name: 'Pull-up', measureType: 'reps' })
    const last = await session(1, [[id, [3]]])
    await setAddedWeight(last.id, last.exercises[0]!.id, 10)
    const routine = {
      id: crypto.randomUUID(),
      prescriptions: [{ ...prescription(id), addedWeight: { min: 5, max: 5 } }],
    } as Routine
    vi.setSystemTime(new Date(2026, 2, 2))
    return { id, routine, last }
  }

  const stored = async (sessionId: string) => (await db.sessions.get(sessionId))!.exercises

  it('starts without it on starting a Routine, adding and swapping', async () => {
    const { id, routine, last } = await weightedPullUp()
    await setUsesAddedWeight(id, false)

    const started = await startSession(routine)
    await addSessionExercise(started.id, id)
    await swapSessionExercise(started.id, started.exercises[0]!.id, id)

    expect((await stored(started.id)).map((each) => each.addedWeight)).toEqual([
      undefined,
      undefined,
    ])
    // What was recorded stays.
    expect((await stored(last.id))[0]!.addedWeight).toBe(10)
  })

  it('starts without the planned one too, and with it again once it is used', async () => {
    const { id } = await createExercise({ name: 'Front lever', measureType: 'reps' })
    const routine = {
      id: crypto.randomUUID(),
      prescriptions: [{ ...prescription(id), addedWeight: { min: 5, max: 5 } }],
    } as Routine
    await setUsesAddedWeight(id, false)
    expect((await startSession(routine)).exercises[0]!.addedWeight).toBeUndefined()

    await setUsesAddedWeight(id, true)

    expect((await startSession(routine)).exercises[0]!.addedWeight).toBe(5)
  })
})

/** A Routine of a Plan, with every field that only the Routine keeps. */
const planned = {
  id: 'routine',
  prescriptions: [
    {
      ...prescription('pull-up'),
      amount: { min: 8, max: 12 },
      laterSets: [
        { min: 3, max: 3 },
        { min: 4, max: 4 },
      ],
      category: 'vertical-pull',
      tensing: { tense: 5, relax: 3 },
      progressHint: 'deeperFirst',
      stepChosenAt: 1,
      addedWeightChosenAt: 2,
    },
  ],
} as Routine

/** What the Session stores of its Plan and week. */
const weekOf = ({ planId, cycleId, week, deload, weekChoiceId }: Session) => ({
  planId,
  cycleId,
  week,
  deload,
  weekChoiceId,
})

describe('starting a Session for a week', () => {
  const cycle = { cycleId: 'cycle', week: 3, deload: false, weekChoiceId: 'choice' }

  it('stores the Plan, Cycle, week and choice, and takes the Sets of that week', async () => {
    const started = await startSession(planned, { planId: 'plan', cycle })

    const stored = (await db.sessions.get(started.id))!
    expect(weekOf(stored)).toEqual({ planId: 'plan', ...cycle })
    expect(stored.exercises[0]!.sets).toEqual([null, null, null, null])
    expect(stored.prescriptions[0]!.sets).toEqual({ min: 4, max: 4 })
  })

  it('takes 1 Set in a Deload week that is left out, and says that it was one', async () => {
    const started = await startSession(planned, {
      planId: 'plan',
      cycle: { ...cycle, week: 6, deload: true },
    })

    expect(started.deload).toBe(true)
    expect(started.exercises[0]!.sets).toEqual([null])
  })

  it('holds only the Plan without a running Cycle, with the Sets of week 1', async () => {
    const started = await startSession(planned, { planId: 'plan' })

    expect(weekOf(started)).toEqual({ planId: 'plan' })
    expect(started.exercises[0]!.sets).toEqual([null, null])
  })

  it.each([
    ['for a week', { planId: 'plan', cycle }],
    ['without one', undefined],
  ])('keeps in its copy only what was planned that day, %s', async (_, plan) => {
    const started = await startSession(planned, plan)

    expect(Object.keys(started.prescriptions[0]!).sort()).toEqual([
      'amount',
      'exerciseId',
      'id',
      'sets',
      'tensing',
    ])
  })
})

describe('the range of a Session exercise', () => {
  it('is that of the Session’s own copy of its Prescription', async () => {
    const started = await startSession(planned)

    expect(rangeOf(started, started.exercises[0]!)).toEqual({ min: 8, max: 12 })
  })

  it('is not there for an Exercise that the Session did not begin with', async () => {
    const started = await startSession(planned)
    await addSessionExercise(started.id, 'plank')
    const stored = (await db.sessions.get(started.id))!

    expect(rangeOf(stored, stored.exercises[1]!)).toBeUndefined()
  })
})
