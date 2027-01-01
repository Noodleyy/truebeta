// Archiving and deleting a Plan, and what a Merge makes of a deletion.
import { describe, expect, it } from 'vitest'
import {
  at,
  archiveRoutines,
  currentWeek,
  hypertrophy,
  setClock,
  start,
  train,
  trainWeek,
} from '../test/cycles.ts'
import { pendingAdvice } from './advice.ts'
import { builtInPlans } from './builtInPlans.ts'
import { homePlans, planCycles } from './cycleRules.ts'
import { finishCycle, goToWeek, readCycleRecords, startCycle, stopCycle } from './cycles.ts'
import { db } from './db.ts'
import { exportFileMarker } from './exportFormat.ts'
import { mergeImportFile, readImportFile, replaceWithImportFile } from './importFile.ts'
import { isLive } from './live.ts'
import {
  archivePlan,
  bringBackPlan,
  deletePlan,
  undoPlanPutAway,
  type PlanPutAway,
} from './planArchive.ts'
import type { Plan } from './plans.ts'
import { updateRoutine } from './routines.ts'

const stored = async (planId: string) => (await db.plans.get(planId))!

const cyclesOf = async (plan: Plan) =>
  planCycles(await stored(plan.id), await readCycleRecords()).map(({ week, ended }) => [
    week,
    ended,
  ])

/** A Plan in week 2 of its running Cycle. */
async function running() {
  setClock(at(4))
  const plan = await hypertrophy()
  const cycle = await startCycle(plan.id)
  await trainWeek(plan)
  setClock(at(5))
  return { plan, cycle }
}

describe('archiving a Plan', () => {
  it('stops the running Cycle, and leaves its Routines as they are', async () => {
    const { plan } = await running()

    await archivePlan(plan.id)

    expect(await stored(plan.id)).toMatchObject({ archived: true })
    expect(await cyclesOf(plan)).toEqual([[2, 'stopped']])
    expect((await db.routines.toArray()).map((routine) => routine.archived)).toEqual(
      plan.routineIds.map(() => undefined),
    )
  })

  it('brings back its Routines without a running Cycle, one Archived by itself still so', async () => {
    const { plan } = await running()
    await archiveRoutines([plan.routineIds[1]!])
    await archivePlan(plan.id)

    await bringBackPlan(plan.id)

    expect(await stored(plan.id)).toMatchObject({ archived: false })
    expect(await currentWeek(plan.id)).toBeUndefined()
    expect((await db.routines.get(plan.routineIds[1]!))!.archived).toBe(true)
  })

  it('has no running Cycle, also when a Merge brought one, and comes back without', async () => {
    const { plan } = await running()
    await archivePlan(plan.id)
    // As a Merge would bring it in: started on a device that had not archived the Plan.
    setClock(at(6))
    await startCycle(plan.id)

    expect(await currentWeek(plan.id)).toBeUndefined()
    await bringBackPlan(plan.id)
    expect(await currentWeek(plan.id)).toBeUndefined()
  })

  it('is undone with the Cycle running again', async () => {
    const { plan } = await running()

    await undoPlanPutAway(await archivePlan(plan.id))

    expect((await stored(plan.id)).archived).toBe(false)
    expect((await currentWeek(plan.id))?.week).toBe(2)
    expect(await db.cycles.toArray()).toEqual([expect.not.objectContaining({ ended: 'stopped' })])
  })

  it('leaves a Cycle that was stopped before as it was, also after Undo', async () => {
    const { plan, cycle } = await running()
    await stopCycle(cycle.id)

    await undoPlanPutAway(await archivePlan(plan.id))

    expect(await cyclesOf(plan)).toEqual([[2, 'stopped']])
  })
})

describe('deleting a Plan', () => {
  async function archived() {
    const made = await running()
    await archiveRoutines([made.plan.routineIds[1]!])
    await archivePlan(made.plan.id)
    return made
  }

  it('takes the Plan, its Routines and its Cycles, and keeps Exercises and Sessions', async () => {
    const { plan } = await archived()

    await deletePlan(plan.id)

    for (const table of [db.plans, db.routines, db.cycles]) {
      expect((await table.toArray()).filter(isLive)).toEqual([])
    }
    const sessions = (await db.sessions.toArray()).filter(isLive)
    expect(sessions.map((session) => session.planId)).toEqual(plan.routineIds.map(() => plan.id))
    expect((await db.exercises.toArray()).filter(isLive)).toHaveLength(1)
  })

  it('is only for an Archived one', async () => {
    const { plan } = await running()

    await expect(deletePlan(plan.id)).rejects.toThrow()

    expect(isLive(await stored(plan.id))).toBe(true)
    expect((await db.routines.toArray()).filter(isLive)).toHaveLength(4)
  })

  it('is undone as it was, also when the Exercise was deleted meanwhile', async () => {
    const { plan } = await archived()
    const before = await readEverything()
    const putAway = await deletePlan(plan.id)
    await db.exercises.update('pull-up', { deletedAt: Date.now() })
    setClock(at(6))

    await undoPlanPutAway(putAway)

    const withoutStamps = (records: object[]) =>
      records.map((record) => ({ ...record, updatedAt: 0 }))
    const after = await readEverything()
    expect(withoutStamps(after.plans)).toEqual(withoutStamps(before.plans))
    expect(withoutStamps(after.routines)).toEqual(withoutStamps(before.routines))
    expect(withoutStamps(after.cycles)).toEqual(withoutStamps(before.cycles))
    expect(await db.exercises.get('pull-up')).toMatchObject({ deletedAt: null, archived: true })
  })

  it('does not move a stopped Cycle on after Undo, with a Session from another device', async () => {
    const { plan } = await running()
    await archivePlan(plan.id)
    setClock(at(6))
    // As a Merge would bring it in: trained without knowing that the Cycle was stopped.
    const [cycle] = await db.cycles.toArray()
    const session = (await db.sessions.toArray())[0]!
    await db.sessions.add({
      ...session,
      id: 'elsewhere',
      week: 2,
      weekChoiceId: cycle!.choice.id,
      createdAt: Date.now(),
    })
    setClock(at(7))

    await undoPlanPutAway(await deletePlan(plan.id))

    const [state] = planCycles(await stored(plan.id), await readCycleRecords())
    expect(state!.done.size).toBe(0)
  })
})

const readEverything = async () => ({
  plans: await db.plans.toArray(),
  routines: await db.routines.toArray(),
  cycles: await db.cycles.toArray(),
})

/** Everything on this device, as an Export file. */
async function save() {
  return readImportFile(
    JSON.stringify({
      format: exportFileMarker,
      formatVersion: 4,
      exportedAt: Date.now(),
      appVersion: 'test',
      exercises: await db.exercises.toArray(),
      sessions: await db.sessions.toArray(),
      ...(await readEverything()),
    }),
  )
}

describe('a Merge of a deleted Plan', () => {
  /**
   * The phone deletes the Plan on the 6th and the tablet, without knowing, does its part on the 7th.
   * Gives what is live after a Merge, both ways round.
   */
  async function merged(onTablet: (routineId: string, cycleId: string) => Promise<unknown>) {
    setClock(at(4))
    const plan = await hypertrophy()
    const { id: cycleId } = await startCycle(plan.id)
    const shared = await save()

    setClock(at(6))
    await archivePlan(plan.id)
    await deletePlan(plan.id)
    const phone = await save()
    await replaceWithImportFile(shared)
    setClock(at(7))
    await onTablet(plan.routineIds[0]!, cycleId)
    const tablet = await save()

    const after = []
    for (const [device, other] of [
      [tablet, phone],
      [phone, tablet],
    ]) {
      await replaceWithImportFile(device!)
      await mergeImportFile(other!)
      after.push({
        routineId: plan.routineIds[0]!,
        plans: (await db.plans.toArray()).filter(isLive),
        routines: (await db.routines.toArray()).filter(isLive),
        sessions: (await db.sessions.toArray()).filter(isLive),
      })
    }
    return after
  }

  it('keeps a Routine that was changed later, as an ordinary one with week 1', async () => {
    const after = await merged(async (routineId, cycleId) => {
      await goToWeek(cycleId, 2)
      const routine = (await db.routines.get(routineId))!
      await updateRoutine(routineId, { ...routine, name: 'Changed' })
    })

    for (const { plans, routines, routineId } of after) {
      expect(plans).toEqual([])
      expect(routines.map(({ id, name }) => [id, name])).toEqual([[routineId, 'Changed']])
      const session = await start(routineId)
      expect(session).not.toHaveProperty('planId')
      expect(session.prescriptions[0]!.sets).toEqual({ min: 2, max: 2 })
    }
  })

  it('keeps only the Sessions that were logged later', async () => {
    const after = await merged((routineId) => train(routineId))

    for (const { plans, routines, sessions } of after) {
      expect(plans).toEqual([])
      expect(routines).toEqual([])
      expect(sessions).toHaveLength(1)
    }
  })
})

describe('what Home asks about a Plan that is archived', () => {
  const asked = async () => {
    const plans = await db.plans.toArray()
    const records = await readCycleRecords()
    return {
      afterBreak: homePlans(plans, records, Date.now()).filter((each) => each.daysAway),
      advice: pendingAdvice(plans, records),
    }
  }

  it('is no question after a break, until Undo', async () => {
    const { plan } = await running()
    setClock(at(28))
    expect((await asked()).afterBreak).toHaveLength(1)

    const putAway = await archivePlan(plan.id)
    expect((await asked()).afterBreak).toEqual([])

    await undoPlanPutAway(putAway)
    expect((await asked()).afterBreak).toHaveLength(1)
  })

  it('is no question after a break once it is brought back, without a running Cycle', async () => {
    const { plan } = await running()
    setClock(at(28))
    await archivePlan(plan.id)

    await bringBackPlan(plan.id)

    expect((await asked()).afterBreak).toEqual([])
  })

  it.each([
    ['Undo', undoPlanPutAway],
    ['bringing it back', (putAway: PlanPutAway) => bringBackPlan(putAway.id)],
  ])('is no advice, and again after %s', async (_, comeBack) => {
    setClock(at(4))
    const plan = await hypertrophy()
    await db.plans.update(plan.id, { builtIn: builtInPlans[0]!.id })
    await finishCycle((await startCycle(plan.id)).id)
    expect((await asked()).advice).toHaveLength(1)

    const putAway = await archivePlan(plan.id)
    expect((await asked()).advice).toEqual([])

    await comeBack(putAway)
    expect((await asked()).advice).toHaveLength(1)
  })
})
