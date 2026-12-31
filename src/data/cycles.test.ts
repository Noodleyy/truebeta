import { describe, expect, it } from 'vitest'
import { bringBack, putAway, restoreSession } from './archive.ts'
import { isPlanThere, planCycles, upNext } from './cycleRules.ts'
import {
  finishCycle,
  goToWeek,
  readCycleRecords,
  startCycle,
  startFromRoutine,
  stopCycle,
} from './cycles.ts'
import { db } from './db.ts'
import { createRoutine } from './routines.ts'
import { deleteSession, setSessionStart, type Session } from './sessions.ts'
import {
  at,
  currentWeek,
  hypertrophy,
  log,
  note,
  setClock,
  start,
  train,
  trainWeek,
  skill,
  type TestPlan,
} from '../test/cycles.ts'

describe('the week of a Cycle', () => {
  it('passes once every Routine is done, up to the Deload week, after which it is finished', async () => {
    const plan = await hypertrophy()
    await startCycle(plan.id)

    for (const week of [1, 2, 3, 4, 5, 6]) {
      expect(await currentWeek(plan.id)).toMatchObject({ week, deload: week === 6 })
      await trainWeek(plan)
    }

    expect(await currentWeek(plan.id)).toBeUndefined()
  })

  it('counts a Routine done twice once, and a note alone not at all', async () => {
    const plan = await hypertrophy()
    await startCycle(plan.id)
    const [skill1, hyp1, skill2, hyp2] = plan.routineIds

    await train(skill1!)
    await train(skill1!)
    await train(hyp1!)
    await train(skill2!)
    await note(hyp2!)

    expect(await currentWeek(plan.id)).toMatchObject({ week: 1 })
    expect((await currentWeek(plan.id))!.done).toEqual(new Set([skill1, hyp1, skill2]))
  })

  it('goes back when a Session that completed it is deleted, and returns with Undo', async () => {
    const plan = await hypertrophy()
    await startCycle(plan.id)
    const [last] = (await trainWeek(plan)).toReversed()

    await deleteSession(last!.id)
    expect(await currentWeek(plan.id)).toMatchObject({ week: 1 })
    expect((await currentWeek(plan.id))!.done.size).toBe(3)

    await restoreSession(last!.id)
    expect(await currentWeek(plan.id)).toMatchObject({ week: 2 })
  })

  it('stays when something is logged in the new week already', async () => {
    const plan = await hypertrophy()
    await startCycle(plan.id)
    const [first] = await trainWeek(plan)
    await train(plan.routineIds[0]!)

    await deleteSession(first!.id)

    expect(await currentWeek(plan.id)).toMatchObject({ week: 2 })
  })

  it('passes when the Routine that was left is archived, and comes back with it', async () => {
    const plan = await hypertrophy()
    await startCycle(plan.id)
    const [skill1, hyp1, skill2, hyp2] = plan.routineIds
    for (const routine of [skill1!, hyp1!, skill2!]) await train(routine)

    await putAway('routine', hyp2!, 'Hypertrophy 2', { inDraft: true })
    expect(await currentWeek(plan.id)).toMatchObject({ week: 2 })

    await bringBack('routine', hyp2!)
    expect(await currentWeek(plan.id)).toMatchObject({ week: 1 })
  })

  it('never changes with the date of a Session', async () => {
    const plan = await hypertrophy()
    await startCycle(plan.id)
    const [first] = await trainWeek(plan)

    await setSessionStart(first!.id, at(1) - 40 * 24 * 60 * 60 * 1000)

    expect(await currentWeek(plan.id)).toMatchObject({ week: 2 })
  })

  it.each([1, 2, 5])(
    'starts week %i fresh when it is gone to, keeping the Sessions',
    async (week) => {
      const plan = await hypertrophy()
      const cycle = await startCycle(plan.id)
      await trainWeek(plan)
      await train(plan.routineIds[0]!)
      const before = await db.sessions.toArray()

      await goToWeek(cycle.id, week)

      expect(await currentWeek(plan.id)).toMatchObject({ week, done: new Set() })
      expect(await db.sessions.toArray()).toEqual(before)
    },
  )

  it('keeps the week in which a Session was started, also when the week changes during it', async () => {
    const plan = await hypertrophy()
    const cycle = await startCycle(plan.id)
    const started = await start(plan.routineIds[0]!)

    await goToWeek(cycle.id, 3)
    await log(started)

    expect(await currentWeek(plan.id)).toMatchObject({ week: 3, done: new Set() })
    expect((await db.sessions.get(started.id))!.week).toBe(1)
  })
})

/** What the Plan says on the current date, with the Routine by its number. */
async function next(plan: TestPlan) {
  const stored = (await db.plans.get(plan.id))!
  const found = upNext(stored, await readCycleRecords(), Date.now())
  return found && [plan.routineIds.indexOf(found.routine.id), found.restFirst]
}

async function upNextPlan(make: () => Promise<TestPlan>) {
  setClock(at(4))
  const plan = await make()
  await startCycle(plan.id)
  return plan
}

describe('up next', () => {
  // The table of the spec: the Routines by their number, on days of January 2027. The 4th is a Monday.
  it.each([
    [
      'hypertrophy, 4 separate days',
      hypertrophy,
      [
        [4, 0],
        [5, 1],
        [6, 2],
        [7, 3],
      ],
    ],
    [
      'hypertrophy, together',
      hypertrophy,
      [
        [4, 0],
        [4, 1],
        [6, 2],
        [6, 3],
      ],
    ],
    [
      'skill, separate',
      skill,
      [
        [4, 0],
        [5, 3],
        [6, 1],
        [8, 2],
      ],
    ],
    [
      'skill, together',
      skill,
      [
        [4, 0],
        [4, 3],
        [6, 1],
        [8, 2],
      ],
    ],
  ])('follows the Plan for %s', async (_, make, schedule) => {
    const plan = await upNextPlan(make)

    for (const [day, routine] of schedule) {
      setClock(at(day!))
      expect(await next(plan)).toEqual([routine, false])
      await train(plan.routineIds[routine!]!)
    }
    expect(await currentWeek(plan.id)).toMatchObject({ week: 2 })
  })

  it('says to rest first when all that is left needs it, with the one that is ready first', async () => {
    const plan = await upNextPlan(hypertrophy)
    await train(plan.routineIds[0]!)
    await train(plan.routineIds[1]!)

    // Skill is ready from Tuesday, hypertrophy from Wednesday.
    expect(await next(plan)).toEqual([2, true])
    setClock(at(5))
    expect(await next(plan)).toEqual([2, false])
  })

  it('takes rest into the next week', async () => {
    const plan = await upNextPlan(skill)
    for (const each of [3, 0, 1]) await train(plan.routineIds[each]!)
    setClock(at(10))
    await train(plan.routineIds[2]!)

    expect(await next(plan)).toEqual([3, false])
    await train(plan.routineIds[3]!)
    expect(await next(plan)).toEqual([0, true])
    setClock(at(12))
    expect(await next(plan)).toEqual([0, false])
  })

  // A Session belongs to the day on which it was started. The clock goes forward in the night of
  // 28 March 2027 and back in that of 31 October.
  it.each([
    [
      'just before midnight',
      new Date(2027, 0, 4, 23, 59),
      new Date(2027, 0, 5, 23, 59),
      new Date(2027, 0, 6, 0, 0),
    ],
    [
      'just after midnight',
      new Date(2027, 0, 5, 0, 1),
      new Date(2027, 0, 6, 23, 59),
      new Date(2027, 0, 7, 0, 0),
    ],
    [
      'when the clock goes forward',
      new Date(2027, 2, 27, 23, 30),
      new Date(2027, 2, 28, 23, 59),
      new Date(2027, 2, 29, 0, 0),
    ],
    [
      'when the clock goes back',
      new Date(2027, 9, 30, 0, 30),
      new Date(2027, 9, 31, 23, 59),
      new Date(2027, 10, 1, 0, 0),
    ],
  ])('counts rest in calendar days %s', async (_, trained, tooSoon, ready) => {
    const plan = await upNextPlan(hypertrophy)
    setClock(trained.getTime())
    await train(plan.routineIds[1]!)
    for (const each of [0, 2]) await train(plan.routineIds[each]!)

    setClock(tooSoon.getTime())
    expect(await next(plan)).toEqual([3, true])
    setClock(ready.getTime())
    expect(await next(plan)).toEqual([3, false])
  })

  it('needs no rest for a note, nor for the Sessions of another Plan', async () => {
    const plan = await upNextPlan(hypertrophy)
    const other = await hypertrophy()
    await train(other.routineIds[1]!)
    await note(plan.routineIds[1]!)

    expect(await next(plan)).toEqual([0, false])
    await train(plan.routineIds[0]!)
    expect(await next(plan)).toEqual([1, false])
  })

  it('is not there without a running Cycle', async () => {
    const plan = await hypertrophy()

    expect(await next(plan)).toBeUndefined()
  })
})

describe('a Session of a Routine of a Plan', () => {
  const sets = (session: Session) => session.exercises[0]!.sets.length

  it('has the Sets of the current week, and its Cycle', async () => {
    const plan = await hypertrophy()
    const cycle = await startCycle(plan.id)
    await goToWeek(cycle.id, 2)

    const session = await start(plan.routineIds[0]!)

    expect(sets(session)).toBe(3)
    expect(session).toMatchObject({ planId: plan.id, cycleId: cycle.id, week: 2, deload: false })
  })

  it('has the Sets of week 1 without a running Cycle, and holds only the Plan', async () => {
    const plan = await hypertrophy()

    const session = await start(plan.routineIds[0]!)

    expect(sets(session)).toBe(2)
    expect(session.planId).toBe(plan.id)
    expect(session.cycleId).toBeUndefined()
    expect(session.week).toBeUndefined()
  })

  it('has 1 Set in the Deload week', async () => {
    const plan = await hypertrophy()
    await goToWeek((await startCycle(plan.id)).id, 6)

    const session = await start(plan.routineIds[0]!)

    expect(sets(session)).toBe(1)
    expect(session.deload).toBe(true)
  })

  it('holds no Plan for a Routine outside one', async () => {
    await hypertrophy()
    const routine = await createRoutine({
      name: 'My own',
      icon: 'strength',
      colour: 1,
      prescriptions: [],
    })

    expect((await startFromRoutine(routine)).planId).toBeUndefined()
  })
})

describe('a Plan without any Routine left', () => {
  it('counts as not there, and is back when a Routine comes back', async () => {
    const plan = await hypertrophy()
    await startCycle(plan.id)
    for (const id of plan.routineIds) await putAway('routine', id, 'Routine', { inDraft: true })
    const there = async () => isPlanThere(plan, await db.routines.toArray())

    expect(await there()).toBe(false)
    expect(await currentWeek(plan.id)).toBeUndefined()

    await bringBack('routine', plan.routineIds[0]!)

    expect(await there()).toBe(true)
    expect(await currentWeek(plan.id)).toMatchObject({ week: 1 })
  })
})

describe('more than one Cycle', () => {
  const states = async (plan: TestPlan) =>
    planCycles(plan, await readCycleRecords()).map(({ week, ended }) => [week, ended])

  it('runs the one of a Plan that was started last, and the older one counts as stopped', async () => {
    setClock(at(4))
    const plan = await hypertrophy()
    await startCycle(plan.id)
    await trainWeek(plan)
    setClock(at(5))
    await startCycle(plan.id)

    expect(await states(plan)).toEqual([
      [1, undefined],
      [2, 'stopped'],
    ])
  })

  it('keeps a finished one as finished', async () => {
    setClock(at(4))
    const plan = await hypertrophy()
    await goToWeek((await startCycle(plan.id)).id, 6)
    await trainWeek(plan)
    setClock(at(5))
    await startCycle(plan.id)

    expect(await states(plan)).toEqual([
      [1, undefined],
      [6, 'finished'],
    ])
  })

  it('does not bring back an older one when the latest is stopped', async () => {
    setClock(at(4))
    const plan = await hypertrophy()
    await startCycle(plan.id)
    setClock(at(5))
    await stopCycle((await startCycle(plan.id)).id)

    expect(await currentWeek(plan.id)).toBeUndefined()
  })
})

describe('the end of a Cycle', () => {
  it('can be stopped, and a later Cycle starts in week 1', async () => {
    setClock(at(4))
    const plan = await hypertrophy()
    const cycle = await startCycle(plan.id)
    await trainWeek(plan)

    await stopCycle(cycle.id)
    expect(await currentWeek(plan.id)).toBeUndefined()

    setClock(at(5))
    await startCycle(plan.id)
    expect(await currentWeek(plan.id)).toMatchObject({ week: 1, done: new Set() })
  })

  it('can be finished in the Deload week without doing its Routines', async () => {
    const plan = await hypertrophy()
    const cycle = await startCycle(plan.id)
    await goToWeek(cycle.id, 6)

    await finishCycle(cycle.id)

    expect(await currentWeek(plan.id)).toBeUndefined()
    expect((await db.cycles.get(cycle.id))!.ended).toBe('finished')
  })
})
