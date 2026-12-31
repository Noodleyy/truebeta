// The week after a Merge of two devices: the first four rows of the table in the spec.
import { describe, expect, it } from 'vitest'
import { at, currentWeek, hypertrophy, setClock, train, type TestPlan } from '../test/cycles.ts'
import { planCycles } from './cycleRules.ts'
import { goToWeek, readCycleRecords, startCycle, stopCycle } from './cycles.ts'
import { db } from './db.ts'
import { exportFileMarker } from './exportFormat.ts'
import { mergeImportFile, readImportFile, replaceWithImportFile } from './importFile.ts'
import { updateRoutine } from './routines.ts'

/** Everything on this device, as an Export file. */
async function save() {
  return readImportFile(
    JSON.stringify({
      format: exportFileMarker,
      formatVersion: 4,
      exportedAt: Date.now(),
      appVersion: 'test',
      exercises: await db.exercises.toArray(),
      routines: await db.routines.toArray(),
      sessions: await db.sessions.toArray(),
      plans: await db.plans.toArray(),
      cycles: await db.cycles.toArray(),
    }),
  )
}

type Act = (plan: TestPlan, cycleId: string) => Promise<unknown>

const trainRoutines =
  (...numbers: number[]) =>
  async (plan: TestPlan) => {
    for (const number of numbers) await train(plan.routineIds[number]!)
  }

/**
 * Both devices start with the same data. The phone does its part on the 6th and the tablet, without
 * knowing, on the 7th. Gives where the Cycle stands after a Merge, both ways round.
 */
async function merged(before: Act, onPhone: Act, onTablet: Act) {
  setClock(at(4))
  const plan = await hypertrophy()
  const { id: cycleId } = await startCycle(plan.id)
  await before(plan, cycleId)
  const shared = await save()

  setClock(at(6))
  await onPhone(plan, cycleId)
  const phone = await save()
  await replaceWithImportFile(shared)
  setClock(at(7))
  await onTablet(plan, cycleId)
  const tablet = await save()

  const after = []
  for (const [device, other] of [
    [tablet, phone],
    [phone, tablet],
  ]) {
    await replaceWithImportFile(device!)
    await mergeImportFile(other!)
    const state = await currentWeek(plan.id)
    const cycles = planCycles((await db.plans.get(plan.id))!, await readCycleRecords())
    after.push({
      week: state?.week,
      stopped: cycles.map(({ week, ended }) => [week, ended]),
      done: state && state.done.size,
      sessions: (await db.sessions.toArray()).length,
      routine: (await db.routines.get(plan.routineIds[0]!))!,
    })
  }
  return after
}

/** Changes the Sets of week 5 of the first Routine. */
const changeWeek5: Act = async (plan) => {
  const routine = (await db.routines.get(plan.routineIds[0]!))!
  const prescriptions = routine.prescriptions.map((each) => ({
    ...each,
    laterSets: [null, null, null, { min: 5, max: 5 }],
  }))
  await updateRoutine(routine.id, { ...routine, prescriptions })
}

describe('the week after a Merge', () => {
  it('is that of the device that went further, with the change of the other', async () => {
    const after = await merged(trainRoutines(0, 1, 2, 3), trainRoutines(0, 1, 2, 3), changeWeek5)

    for (const each of after) {
      expect(each.week).toBe(3)
      expect(each.routine.prescriptions[0]!.laterSets![3]).toEqual({ min: 5, max: 5 })
    }
  })

  it('counts the Routines that each did together', async () => {
    const after = await merged(trainRoutines(), trainRoutines(0, 1), trainRoutines(2, 3))

    expect(after.map(({ week }) => week)).toEqual([2, 2])
  })

  it.each<[string, Act, number | undefined]>([
    ['the Cycle was stopped', (_, cycleId) => stopCycle(cycleId), undefined],
    ['week 1 was chosen', (_, cycleId) => goToWeek(cycleId, 1), 1],
  ])('holds the choice when %s before the other trained', async (_, choice, week) => {
    const after = await merged(trainRoutines(0, 1, 2, 3), choice, trainRoutines(0))

    for (const each of after) {
      expect(each).toMatchObject({ week, done: week && 0, sessions: 5 })
    }
  })

  it('leaves a stopped Cycle in the week in which it was stopped', async () => {
    const after = await merged(
      trainRoutines(0, 1, 2, 3),
      (_, cycleId) => stopCycle(cycleId),
      trainRoutines(0, 1, 2, 3),
    )

    for (const each of after) expect(each.stopped).toEqual([[2, 'stopped']])
  })

  it('is that of the Cycle that was started last, when each started one', async () => {
    const startAnew: Act = (plan) => startCycle(plan.id)
    const after = await merged(trainRoutines(), startAnew, async (plan, cycleId) => {
      await startAnew(plan, cycleId)
      await train(plan.routineIds[0]!)
    })

    for (const each of after) expect(each).toMatchObject({ week: 1, done: 1 })
  })
})
