// What changed in a Cycle, and which Cycles came before the running one. Worked out from the
// Sessions every time (ADR 0009). Pure functions over the records.
import { planCycles, type CycleRecords } from './cycleRules.ts'
import type { Exercise, ProgressionStep } from './exercises.ts'
import { isDone, rangeOf } from './lastTime.ts'
import { isLive } from './live.ts'
import type { Plan } from './plans.ts'
import { rangeKey } from './progress.ts'
import type { Range } from './routines.ts'
import { loggedSets, type Session, type SessionExercise } from './sessions.ts'

export interface BestSet {
  /** In reps or seconds. */
  value: number
  /** Left out for a Set that was done without one. */
  step?: ProgressionStep
  /** In kg. Left out without any. */
  addedWeight?: number
}

/** What was done of one Exercise with one range. */
export interface ExerciseChange {
  exercise: Exercise
  /** Left out for an Exercise that was added during a Session. */
  range?: Range
  /** The best Set of the first week in which it was done. */
  first: BestSet
  /** That of the last week. Left out when it was done in one week only. */
  last?: BestSet
}

/** The Sets of one Session exercise, which all share its step and Added weight, as the best one. */
function bestOf(done: SessionExercise, { measureType, ladder = [] }: Exercise) {
  // Reps and seconds cannot be compared.
  const values = loggedSets(done).flatMap((set) =>
    set.measureType === measureType ? [set.value] : [],
  )
  if (values.length === 0) return undefined
  const step = ladder.find((each) => each.id === done.step)
  const best: BestSet = { value: Math.max(...values) }
  if (step) best.step = step
  if (done.addedWeight) best.addedWeight = done.addedWeight
  return best
}

/** Above 0 when `a` is the better one: the harder step, then more weight, then more reps. */
function compare(a: BestSet, b: BestSet, { ladder = [] }: Exercise) {
  const rung = ({ step }: BestSet) => ladder.findIndex((each) => each.id === step?.id)
  return rung(a) - rung(b) || (a.addedWeight ?? 0) - (b.addedWeight ?? 0) || a.value - b.value
}

/**
 * Per Exercise and range, the first week against the last one before the Deload week, in order of
 * time: weeks may have been skipped or repeated. In the order in which they were first done.
 */
export function cycleChanges(
  cycleId: string,
  sessions: Session[],
  exercises: Exercise[],
): ExerciseChange[] {
  const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]))
  const inOrder = sessions
    .filter((session) => isLive(session) && session.cycleId === cycleId && !session.deload)
    .sort((a, b) => a.startedAt - b.startedAt)

  const rows = new Map<
    string,
    { exercise: Exercise; range?: Range | undefined; weeks: Map<string, BestSet> }
  >()
  for (const session of inOrder) {
    // A week that was chosen anew is another one than the same week before.
    const week = `${session.week} ${session.weekChoiceId}`
    for (const done of session.exercises) {
      const exercise = byId.get(done.exerciseId)
      const best = exercise && bestOf(done, exercise)
      if (!best) continue
      const range = rangeOf(session, done)
      const key = `${exercise.id} ${range && rangeKey(range)}`
      const row = rows.get(key) ?? { exercise, range, weeks: new Map<string, BestSet>() }
      rows.set(key, row)
      const other = row.weeks.get(week)
      if (!other || compare(best, other, exercise) > 0) row.weeks.set(week, best)
    }
  }

  return [...rows.values()].map(({ exercise, range, weeks }) => {
    const [first, ...later] = weeks.values()
    const last = later.at(-1)
    return { exercise, ...(range && { range }), first: first!, ...(last && { last }) }
  })
}

export interface EarlierCycle {
  id: string
  /** The starts of the first and the last of its Sessions with a logged Set. */
  from: number
  to: number
  ended: 'stopped' | 'finished'
  /** The week it got to. */
  week: number
  changes: ExerciseChange[]
}

/** The Cycles of the Plan that ended and have a logged Set, the one started last first. */
export function earlierCycles(
  plan: Plan,
  records: CycleRecords,
  exercises: Exercise[],
): EarlierCycle[] {
  return planCycles(plan, records).flatMap(({ cycle: { id }, week, ended }) => {
    const starts = records.sessions
      .filter((each) => isLive(each) && each.cycleId === id && each.exercises.some(isDone))
      .map((each) => each.startedAt)
    if (!ended || starts.length === 0) return []
    return {
      id,
      from: Math.min(...starts),
      to: Math.max(...starts),
      ended,
      week,
      changes: cycleChanges(id, records.sessions, exercises),
    }
  })
}
