// What the athlete does with a Cycle. Only those choices are stored: the rest follows from the
// Sessions (cycleRules.ts, ADR 0009).
import { useLiveQuery } from 'dexie-react-hooks'
import { askedAbout, pendingAdvice, type PendingAdvice } from './advice.ts'
import {
  cycleChanges,
  earlierCycles,
  type EarlierCycle,
  type ExerciseChange,
} from './cycleChanges.ts'
import {
  archivedPlans,
  goOnWith,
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
import { write } from './storage.ts'
import { useTimeOfVisit } from './useTimeOfVisit.ts'

const newWeekChoice = (week: number) => ({ id: crypto.randomUUID(), week, at: Date.now() })

/**
 * A new Cycle of the Plan, in week 1. An older one of it counts as stopped from now on, unless it was
 * finished: starting is a choice too, so its advice is answered.
 */
export function startCycle(planId: string): Promise<Cycle> {
  const tables = [db.routines, db.sessions, db.plans, db.cycles]
  return write(() =>
    db.transaction('rw', tables, async () => {
      const builtIn = (await db.plans.get(planId))?.builtIn
      await answerAdviceWhere((advice) => advice.plan.id === planId || advice.other.id === builtIn)
      return addRecord(db.cycles, { planId, choice: newWeekChoice(1) })
    }),
  )
}

/**
 * Stores that the Cycle is finished, so that deleting an old Session cannot undo that, and that its
 * advice is answered.
 */
export function answerAdvice(cycleId: string): Promise<void> {
  return updateRecord(db.cycles, cycleId, { ended: 'finished', adviceAnswered: true })
}

/** Answers every advice that still waits and fits. */
export async function answerAdviceWhere(fits: (advice: PendingAdvice) => boolean) {
  const pending = pendingAdvice(await db.plans.toArray(), await readCycleRecords())
  for (const advice of pending.filter(fits)) await answerAdvice(advice.cycleId)
}

export interface ShownAdvice extends PendingAdvice {
  /** What changed in the Cycle: that of the Routines that are asked about, or all of it. */
  changes: ExerciseChange[]
}

/** The advice that waits for an answer. `undefined` while loading. */
export function useAdvice(): ShownAdvice[] | undefined {
  return useLiveQuery(async () => {
    const records = await readCycleRecords()
    const exercises = await db.exercises.toArray()
    return pendingAdvice(await db.plans.toArray(), records).map((advice) => ({
      ...advice,
      changes: cycleChanges(advice.cycleId, askedAbout(advice, records.sessions), exercises),
    }))
  })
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

/** The answer after a break that changes nothing but that it was asked. */
export function goOnWithWeek(cycleId: string): Promise<void> {
  return updateRecord(db.cycles, cycleId, { wentOnAt: Date.now() })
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

/** The live Plan that has the Routine. */
async function planOf(routineId: string) {
  return (await db.plans.toArray()).find(
    (each) => isLive(each) && each.routines.some((own) => own.routineId === routineId),
  )
}

/** The Plan of a Routine, as far as its editor shows it. */
export interface RoutinePlan {
  name: string
  weeks: number
  /** Left out without a running Cycle. */
  currentWeek?: number
}

/** `undefined` while loading, `null` for a Routine outside a Plan. */
export function useRoutinePlan(routineId: string): RoutinePlan | null | undefined {
  return useLiveQuery(async () => {
    const plan = await planOf(routineId)
    if (!plan) return null
    const running = runningCycle(plan, await readCycleRecords())
    const { name, weeks } = plan
    return { name, weeks, ...(running && { currentWeek: running.week }) }
  }, [routineId])
}

/**
 * The Routine to go on with after this Session, worked out as of `now`. `null` when there is none,
 * `undefined` while loading.
 */
export function useGoOnWith(session: Session | null | undefined, now: number) {
  return useLiveQuery(async () => {
    if (!session) return undefined
    const plan = session.planId === undefined ? undefined : await db.plans.get(session.planId)
    if (!plan || !isLive(plan)) return null
    return goOnWith(session, plan, await readCycleRecords(), now) ?? null
  }, [session, now])
}

/**
 * Starts a Session from a Routine. One of a Plan gets the Plan, and while that has a running Cycle
 * also its Cycle and week, so that it starts with the Sets of that week.
 */
export async function startFromRoutine(routine: Routine): Promise<Session> {
  const plan = await planOf(routine.id)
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
