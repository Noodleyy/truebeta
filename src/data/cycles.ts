// What the athlete does with a Cycle. Only those choices are stored: the rest follows from the
// Sessions (cycleRules.ts, ADR 0009).
import { useLiveQuery } from 'dexie-react-hooks'
import { earlierCycles, type EarlierCycle } from './cycleChanges.ts'
import {
  archivedPlans,
  homePlans,
  isPlanThere,
  planRoutines,
  routineIdsOfPlans,
  runningCycle,
  type CycleRecords,
  type ArchivedPlan,
  type CycleState,
  type HomePlan,
} from './cycleRules.ts'
import { db } from './db.ts'
import { isLive } from './live.ts'
import type { Cycle, Plan } from './plans.ts'
import { addRecord, updateRecord } from './records.ts'
import type { Routine } from './routines.ts'
import { startSession, type Session } from './sessions.ts'
import { useTimeOfVisit } from './useTimeOfVisit.ts'

const newWeekChoice = (week: number) => ({ id: crypto.randomUUID(), week, at: Date.now() })

/** A new Cycle of the Plan, in week 1. An older one of it counts as stopped from now on. */
export function startCycle(planId: string): Promise<Cycle> {
  return addRecord(db.cycles, { planId, choice: newWeekChoice(1) })
}

/** The week starts fresh, with none of its Routines done. Logged Sessions do not change. */
export function goToWeek(cycleId: string, week: number): Promise<void> {
  return updateRecord(db.cycles, cycleId, { choice: newWeekChoice(week) })
}

/** Ends it early: it does not count as finished. */
export function stopCycle(cycleId: string): Promise<void> {
  return updateRecord(db.cycles, cycleId, { ended: 'stopped', stoppedAt: Date.now() })
}

/** Undoes stopping it. */
export function resumeCycle(cycleId: string): Promise<void> {
  // Left out is what running is, and an update with `undefined` takes a field away.
  const running = { ended: undefined, stoppedAt: undefined } as unknown as Partial<Cycle>
  return updateRecord(db.cycles, cycleId, running)
}

/** For the Deload week: it counts as finished, also when not every Routine was done. */
export function finishCycle(cycleId: string): Promise<void> {
  return updateRecord(db.cycles, cycleId, { ended: 'finished' })
}

/** Everything that the rules of a Cycle read. */
export async function readCycleRecords(): Promise<CycleRecords> {
  return {
    routines: await db.routines.toArray(),
    cycles: await db.cycles.toArray(),
    sessions: await db.sessions.toArray(),
  }
}

export interface ShownPlan {
  plan: Plan
  /** Those it still has, in its order: not Archived and not deleted. */
  routines: Routine[]
  /** `undefined` without one. */
  running: CycleState | undefined
  /** The Cycles before it that have a logged Set, the one started last first. */
  earlier: EarlierCycle[]
}

/** `undefined` while loading, `null` when the Plan is not there or is Archived. */
export function usePlan(id: string): ShownPlan | null | undefined {
  return useLiveQuery(async () => {
    const plan = await db.plans.get(id)
    const records = await readCycleRecords()
    if (!plan || plan.archived || !isPlanThere(plan, records.routines)) return null
    return {
      plan,
      routines: planRoutines(plan, records.routines),
      running: runningCycle(plan, records),
      earlier: earlierCycles(plan, records, await db.exercises.toArray()),
    }
  }, [id])
}

/**
 * Every Plan, also an Archived or deleted one: its Sessions keep its name. `undefined` while
 * loading.
 */
export function usePlansById(): Map<string, Plan> | undefined {
  return useLiveQuery(async () => {
    const all = await db.plans.toArray()
    return new Map(all.map((plan) => [plan.id, plan]))
  })
}

/**
 * The Plans that Home shows, the Archived ones, and which Routines are in a Plan. Worked out as of
 * opening Home or coming back to the app. `undefined` while loading.
 */
export function useHomePlans():
  { plans: HomePlan[]; archived: ArchivedPlan[]; inPlan: Set<string> } | undefined {
  const records = useLiveQuery(async () => ({
    plans: await db.plans.toArray(),
    ...(await readCycleRecords()),
  }))
  const now = useTimeOfVisit()
  return (
    records && {
      plans: homePlans(records.plans, records, now),
      archived: archivedPlans(records.plans, records.routines),
      inPlan: routineIdsOfPlans(records.plans),
    }
  )
}

/**
 * Starts a Session from a Routine. One of a Plan gets the Plan, and while that has a running Cycle
 * also its Cycle and week, so that it starts with the Sets of that week.
 */
export async function startFromRoutine(routine: Routine): Promise<Session> {
  const plan = (await db.plans.toArray()).find(
    (each) => isLive(each) && each.routines.some(({ routineId }) => routineId === routine.id),
  )
  if (!plan) return startSession(routine)
  const running = runningCycle(plan, await readCycleRecords())
  return startSession(routine, {
    planId: plan.id,
    ...(running && {
      cycle: {
        cycleId: running.cycle.id,
        week: running.week,
        deload: running.deload,
        weekChoiceId: running.cycle.choice.id,
      },
    }),
  })
}
