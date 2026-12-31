// What the athlete does with a Cycle. Only those choices are stored: the rest follows from the
// Sessions (cycleRules.ts, ADR 0009).
import { useLiveQuery } from 'dexie-react-hooks'
import { runningCycle, type CycleRecords } from './cycleRules.ts'
import { db } from './db.ts'
import { isLive } from './live.ts'
import type { Cycle } from './plans.ts'
import { addRecord, updateRecord } from './records.ts'
import type { Routine } from './routines.ts'
import { startSession, type Session } from './sessions.ts'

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
  return updateRecord(db.cycles, cycleId, { ended: 'stopped' })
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
