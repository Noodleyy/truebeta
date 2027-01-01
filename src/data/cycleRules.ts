// The rules of a Cycle: which week it is, which Routines are done and what is up next. All of it is
// worked out from the Sessions, every time (ADR 0009). Nothing here reads or writes the database.
import { isLive } from './live.ts'
import type { Cycle, Plan } from './plans.ts'
import type { Routine } from './routines.ts'
import { isDone } from './lastTime.ts'
import type { Session } from './sessions.ts'

/** What the rules read. Deleted and Archived records may be among them. */
export interface CycleRecords {
  routines: Routine[]
  cycles: Cycle[]
  sessions: Session[]
}

/** The Routines that the Plan still has, in its order: not Archived and not deleted. */
export function planRoutines(plan: Plan, routines: Routine[]): Routine[] {
  const byId = new Map(routines.map((routine) => [routine.id, routine]))
  return plan.routines.flatMap(({ routineId }) => {
    const routine = byId.get(routineId)
    return routine && isLive(routine) && !routine.archived ? [routine] : []
  })
}

/** A deleted Plan, or one without any Routine left, shows nowhere. An Archived one is still there. */
export const isPlanThere = (plan: Plan, routines: Routine[]) =>
  isLive(plan) && planRoutines(plan, routines).length > 0

/** Those with at least one logged Set. A note alone does not count. */
const trained = (sessions: Session[]) =>
  sessions.filter((session) => isLive(session) && session.exercises.some(isDone))

/** Where a Cycle stands. */
export interface CycleState {
  cycle: Cycle
  /** The current week, or for one that ended the week it got to. */
  week: number
  /** Whether that is the Deload week. */
  deload: boolean
  /** The ids of the Routines that were done in that week. */
  done: Set<string>
  /** Left out while it runs. */
  ended?: 'stopped' | 'finished'
}

/**
 * The current week starts at the week that was chosen last, and moves on past every week that is
 * done. It never lies before a week in which something was logged under that choice.
 */
function cycleState(plan: Plan, cycle: Cycle, { routines, sessions }: CycleRecords): CycleState {
  const logged = trained(sessions).filter(
    (session) =>
      session.cycleId === cycle.id &&
      session.weekChoiceId === cycle.choice.id &&
      // Another device may have gone on without knowing that it was stopped.
      (cycle.ended !== 'stopped' || session.createdAt <= (cycle.stoppedAt ?? cycle.updatedAt)),
  )
  const left = planRoutines(plan, routines)
  const doneIn = (week: number) => {
    const started = new Set(
      logged.filter((session) => session.week === week).map((session) => session.routineId),
    )
    return new Set(left.flatMap(({ id }) => (started.has(id) ? [id] : [])))
  }

  let week = Math.max(cycle.choice.week, ...logged.map((session) => session.week!))
  // Without any Routine there is nothing to do, so no week passes.
  while (week <= plan.weeks && left.length > 0 && doneIn(week).size === left.length) week++

  // After the Deload week it is finished.
  const ended = cycle.ended ?? (week > plan.weeks ? 'finished' : undefined)
  week = Math.min(week, plan.weeks)
  return { cycle, week, deload: week === plan.weeks, done: doneIn(week), ...(ended && { ended }) }
}

/**
 * The Cycles of the Plan, the one started last first. Only that one can be running: an older one
 * without an end counts as stopped.
 */
export function planCycles(plan: Plan, records: CycleRecords): CycleState[] {
  return records.cycles
    .filter((cycle) => isLive(cycle) && cycle.planId === plan.id)
    .sort((a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id))
    .map((cycle, index) => {
      const state = cycleState(plan, cycle, records)
      return index === 0 ? state : { ...state, ended: state.ended ?? 'stopped' }
    })
}

/**
 * `undefined` without one, also for a Plan that is not there, and for an Archived one: another
 * device may have gone on with its Cycle without knowing.
 */
export function runningCycle(plan: Plan, records: CycleRecords): CycleState | undefined {
  if (plan.archived || !isPlanThere(plan, records.routines)) return undefined
  const [latest] = planCycles(plan, records)
  return latest?.ended ? undefined : latest
}

/** The number of its calendar day in local time, whatever the clock does in between. */
function dayOf(time: number) {
  const date = new Date(time)
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000
}

/**
 * Whether the calendar days in local time from `last` to `now` make a break: day 14 is still fine,
 * from day 15 it is one.
 */
export const isBreak = (last: number, now: number) => daysBetween(last, now) > 14

const daysBetween = (from: number, to: number) => dayOf(to) - dayOf(from)

/**
 * How many days ago the Plan was last trained, when that makes Home ask how to go on: once per break,
 * and not in week 1. Training without answering ends the break, so that goes on with this week.
 */
function daysToAskAbout(plan: Plan, { cycle, week }: CycleState, sessions: Session[], now: number) {
  if (week === 1) return undefined
  const starts = trained(sessions)
    .filter((session) => session.planId === plan.id)
    .map((session) => session.startedAt)
  if (starts.length === 0) return undefined
  const last = Math.max(...starts)
  // An answer, or a week that was chosen during this break.
  const answered = [cycle.wentOnAt, cycle.choice.at].some(
    (at) => at !== undefined && isBreak(last, at),
  )
  return isBreak(last, now) && !answered ? daysBetween(last, now) : undefined
}

const kindsOf = (plan: Plan) =>
  new Map(plan.routines.map(({ routineId, kind }) => [routineId, kind]))

/** For each kind of Routine, the first day on which the rest rules allow it. */
function readyDays(plan: Plan, sessions: Session[]) {
  const kinds = kindsOf(plan)
  const ready = { skill: 0, hypertrophy: 0 }
  for (const session of trained(sessions)) {
    if (session.planId !== plan.id) continue
    const kind = session.routineId && kinds.get(session.routineId)
    for (const { after, before, fullDays } of plan.restRules) {
      if (after !== kind) continue
      ready[before] = Math.max(ready[before], dayOf(session.startedAt) + fullDays + 1)
    }
  }
  return ready
}

export interface UpNext {
  routine: Routine
  /** All that is left needs rest today. */
  restFirst: boolean
}

/**
 * The first Routine, in the order of the Plan, that is not done this week and does not need rest
 * today. When all that is left needs rest, the one that is ready first. `undefined` without a
 * running Cycle.
 */
export function upNext(plan: Plan, records: CycleRecords, now: number): UpNext | undefined {
  const running = runningCycle(plan, records)
  if (!running) return undefined
  const ready = readyDays(plan, records.sessions)
  const kinds = kindsOf(plan)
  const today = dayOf(now)
  const left = planRoutines(plan, records.routines)
    .filter(({ id }) => !running.done.has(id))
    // Everything that may be done today counts as ready today, so the order of the Plan decides.
    .map((routine) => ({ routine, day: Math.max(today, ready[kinds.get(routine.id)!]) }))
    .sort((a, b) => a.day - b.day)
  const [first] = left
  return first && { routine: first.routine, restFirst: first.day > today }
}

/**
 * After a skill Session with something logged: the hypertrophy Routine that is up next today, so
 * that both fit in one day. `undefined` when there is none, as once the Cycle is finished.
 */
export function goOnWith(
  session: Session,
  plan: Plan,
  records: CycleRecords,
  now: number,
): Routine | undefined {
  const kinds = kindsOf(plan)
  if (plan.archived || kinds.get(session.routineId ?? '') !== 'skill') return undefined
  if (trained([session]).length === 0) return undefined
  const next = upNext(plan, records, now)
  if (!next || next.restFirst || kinds.get(next.routine.id) !== 'hypertrophy') return undefined
  return next.routine
}

/** A Plan as Home shows it. */
export interface HomePlan {
  plan: Plan
  /** Those it still has, in its order. */
  routines: Routine[]
  /** Left out without a running Cycle. */
  running?: CycleState
  upNext?: UpNext
  /** Days since its last workout. Only after a break that Home still has to ask about. */
  daysAway?: number
}

const byAdding = (a: Plan, b: Plan) => a.createdAt - b.createdAt || a.id.localeCompare(b.id)

/** The Plans that Home shows, the one added first first: not Archived, and with a Routine left. */
export function homePlans(plans: Plan[], records: CycleRecords, now: number): HomePlan[] {
  return plans
    .filter((plan) => !plan.archived && isPlanThere(plan, records.routines))
    .sort(byAdding)
    .map((plan) => {
      const running = runningCycle(plan, records)
      const next = upNext(plan, records, now)
      const daysAway = running && daysToAskAbout(plan, running, records.sessions, now)
      return {
        plan,
        routines: planRoutines(plan, records.routines),
        ...(running && { running }),
        ...(next && { upNext: next }),
        ...(daysAway && { daysAway }),
      }
    })
}

/** An Archived Plan, with the Routines that it brings back. */
export type ArchivedPlan = Pick<HomePlan, 'plan' | 'routines'>

/** The one added first first. Like any other Plan, one without a Routine left is not there. */
export function archivedPlans(plans: Plan[], routines: Routine[]): ArchivedPlan[] {
  return plans
    .filter((plan) => plan.archived && isPlanThere(plan, routines))
    .sort(byAdding)
    .map((plan) => ({ plan, routines: planRoutines(plan, routines) }))
}

/** The Plans from a Built-in plan that the athlete has. An Archived one does not count. */
export const plansFrom = (builtInId: string, plans: Plan[], routines: Routine[]) =>
  plans.filter(
    (plan) => plan.builtIn === builtInId && !plan.archived && isPlanThere(plan, routines),
  )

/** Of those, one with a running Cycle, otherwise the latest one. */
export function planFrom(
  builtInId: string,
  plans: Plan[],
  records: CycleRecords,
): { plan: Plan; running: CycleState | undefined } | undefined {
  const theirs = plansFrom(builtInId, plans, records.routines)
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((plan) => ({ plan, running: runningCycle(plan, records) }))
  return theirs.find((each) => each.running) ?? theirs[0]
}

/** The ids of the Routines that belong to a Plan, also to an Archived one: it takes them along. */
export const routineIdsOfPlans = (plans: Plan[]) =>
  new Set(plans.filter(isLive).flatMap((plan) => plan.routines.map(({ routineId }) => routineId)))
