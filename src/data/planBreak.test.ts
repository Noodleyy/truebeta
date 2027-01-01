// The question after a break: when Home has to ask it (cycleRules.ts).
import { describe, expect, it } from 'vitest'
import { homePlans, isBreak } from './cycleRules.ts'
import { goOnWithWeek, goToWeek, readCycleRecords, startCycle, stopCycle } from './cycles.ts'
import { db } from './db.ts'
import { deleteSession } from './sessions.ts'
import { hypertrophy, note, setClock, train, type TestPlan } from '../test/cycles.ts'

/** Noon on that day of 2026: 1 January is a Thursday. Month 0 is January. */
const day = (month: number, date: number, hours = 12, minutes = 0) =>
  new Date(2026, month, date, hours, minutes).getTime()
const january = (date: number) => day(0, date)

/** The number of days that Home asks about at that time, or `undefined` when it does not ask. */
async function daysAway(now: number) {
  const records = await readCycleRecords()
  return homePlans(await db.plans.toArray(), records, now)[0]?.daysAway
}

/** A Plan with a Cycle in `week`, last trained on 1 January. */
async function trained(week = 3, at = january(1)) {
  setClock(at)
  const plan = await hypertrophy()
  const cycle = await startCycle(plan.id)
  await goToWeek(cycle.id, week)
  const session = await train(plan.routineIds[0]!)
  return { plan, cycle, session }
}

describe('a break', () => {
  it.each([
    ['just after midnight', day(0, 1, 0, 1)],
    ['just before midnight', day(0, 1, 23, 59)],
  ])('starts on day 15 after training %s', async (_, last) => {
    await trained(3, last)

    expect(await daysAway(day(0, 15, 23, 59))).toBeUndefined()
    expect(await daysAway(day(0, 16, 0, 1))).toBe(15)
  })

  // The clock goes forward on 29 March 2026 and back on 25 October.
  it.each([
    ['in March', 2],
    ['in October', 9],
  ])('counts calendar days across the clock change %s', (_, month) => {
    const last = day(month, 20, 23, 30)

    expect(isBreak(last, day(month + 1, 3, 23, 59))).toBe(false)
    expect(isBreak(last, day(month + 1, 4, 0, 1))).toBe(true)
  })

  it('is not asked about in week 1', async () => {
    await trained(1)

    expect(await daysAway(january(30))).toBeUndefined()
  })

  it('is not asked about before anything of the Plan was logged', async () => {
    setClock(january(1))
    const plan = await hypertrophy()
    await goToWeek((await startCycle(plan.id)).id, 3)
    await note(plan.routineIds[0]!)

    expect(await daysAway(january(30))).toBeUndefined()
  })

  it('is not asked about without a running Cycle', async () => {
    const { cycle } = await trained()
    await stopCycle(cycle.id)

    expect(await daysAway(january(30))).toBeUndefined()
  })

  it('counts from the last Session of the Plan that is left', async () => {
    const { plan } = await trained()
    setClock(january(10))
    const later = await train(plan.routineIds[1]!)

    expect(await daysAway(january(20))).toBeUndefined()

    await deleteSession(later.id)

    expect(await daysAway(january(20))).toBe(19)
  })

  it.each([
    ['going on with this week', (_: TestPlan, cycle: string) => goOnWithWeek(cycle)],
    ['choosing a week', (_: TestPlan, cycle: string) => goToWeek(cycle, 2)],
  ])('is asked about once: not again after %s, until the next break', async (_, answer) => {
    const { plan, cycle } = await trained()
    setClock(january(20))
    await answer(plan, cycle.id)

    expect(await daysAway(january(20))).toBeUndefined()
    expect(await daysAway(january(60))).toBeUndefined()

    // Training and staying away again.
    setClock(january(61))
    await train(plan.routineIds[1]!)

    expect(await daysAway(january(77))).toBe(16)
  })

  it('is asked about after a week that was chosen before it started', async () => {
    const { cycle } = await trained()
    setClock(january(3))
    await goToWeek(cycle.id, 4)

    expect(await daysAway(january(16))).toBe(15)
  })
})
