// Archiving a Plan as one item and bringing it back, and deleting an Archived one. Nothing that was
// logged is ever lost: Exercises and Sessions stay.
import { restoreExercisesOf } from './archive.ts'
import { runningCycle } from './cycleRules.ts'
import { readCycleRecords, resumeCycle, stopCycle } from './cycles.ts'
import { db } from './db.ts'
import { isLive } from './live.ts'
import type { Plan } from './plans.ts'
import { deleteRecordIf, restoreRecord, updateRecord } from './records.ts'
import { write } from './storage.ts'

/** A Plan that was archived or deleted, with what Undo needs. */
export type PlanPutAway = { kind: 'plan'; id: string; name: string } & (
  | { how: 'archived'; /** The Cycle that it stopped. */ stoppedCycleId?: string }
  | { how: 'deleted'; routineIds: string[]; cycleIds: string[] }
)

const tables = () => [db.exercises, db.routines, db.sessions, db.plans, db.cycles]

const change = <T>(run: () => Promise<T>) => write(() => db.transaction('rw', tables(), run))

async function planOf(id: string): Promise<Plan> {
  const plan = await db.plans.get(id)
  if (!plan || !isLive(plan)) throw new Error('This Plan is no longer there.')
  return plan
}

/** Stops a running Cycle, and gives its id. The Routines are not touched. */
async function stopRunning(plan: Plan) {
  const running = runningCycle(plan, await readCycleRecords())
  if (running) await stopCycle(running.cycle.id)
  return running?.cycle.id
}

export function archivePlan(id: string): Promise<PlanPutAway> {
  return change(async () => {
    const plan = await planOf(id)
    const stoppedCycleId = await stopRunning(plan)
    await updateRecord(db.plans, id, { archived: true })
    return {
      kind: 'plan',
      id,
      name: plan.name,
      how: 'archived',
      ...(stoppedCycleId && { stoppedCycleId }),
    }
  })
}

/** From the Archived group: without a running Cycle, also one that a Merge brought in since. */
export function bringBackPlan(id: string): Promise<void> {
  return change(async () => {
    await updateRecord(db.plans, id, { archived: false })
    // Only now does a Cycle that a Merge brought in count as running.
    await stopRunning(await planOf(id))
  })
}

/** An Archived Plan only. Its Routines and Cycles go with it. */
export function deletePlan(id: string): Promise<PlanPutAway> {
  return change(async () => {
    const plan = await planOf(id)
    if (!plan.archived) throw new Error('Only an Archived Plan can be deleted.')
    const routineIds = (await db.routines.bulkGet(plan.routines.map((each) => each.routineId)))
      .filter((routine) => routine !== undefined)
      .filter(isLive)
      .map((routine) => routine.id)
    const cycleIds = (await db.cycles.toArray())
      .filter((cycle) => isLive(cycle) && cycle.planId === id)
      .map((cycle) => cycle.id)
    const always = () => true
    for (const routineId of routineIds) await deleteRecordIf(db.routines, routineId, always)
    for (const cycleId of cycleIds) await deleteRecordIf(db.cycles, cycleId, always)
    await deleteRecordIf(db.plans, id, always)
    return { kind: 'plan', id, name: plan.name, how: 'deleted', routineIds, cycleIds }
  })
}

export function undoPlanPutAway(putAway: PlanPutAway): Promise<void> {
  return change(async () => {
    if (putAway.how === 'archived') {
      await updateRecord(db.plans, putAway.id, { archived: false })
      const { stoppedCycleId } = putAway
      if (stoppedCycleId) await resumeCycle(stoppedCycleId)
      return
    }
    await restoreRecord(db.plans, putAway.id, {})
    for (const routineId of putAway.routineIds) {
      await restoreRecord(db.routines, routineId, {})
      const routine = await db.routines.get(routineId)
      await restoreExercisesOf(routine?.prescriptions ?? [])
    }
    for (const cycleId of putAway.cycleIds) await restoreRecord(db.cycles, cycleId, {})
  })
}
