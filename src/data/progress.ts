import { useExercises, type Exercise, type ProgressionStep } from './exercises.ts'
import type { Range } from './routines.ts'
import { rangeOf } from './lastTime.ts'
import { loggedSets, useSessions, type Session, type SessionExercise } from './sessions.ts'

/** What one Session achieved for an Exercise on one Progression step. */
export interface SessionResult {
  sessionId: string
  startedAt: number
  /** The best Set, in reps or seconds. */
  value: number
  /** Left out for Sets that were done without one. */
  step?: ProgressionStep
  /** In kg, the heaviest used on that step. Left out without any. */
  addedWeight?: number
  /** Whether the Session was one of a Deload week. Left out if not. */
  deload?: true
}

/** The results of an Exercise, all of them or those of one range. */
interface ProgressResults {
  /**
   * One per Session that logged a Set of it, oldest first, on the hardest Progression step done in
   * that Session: an easier one next to it is a warm-up or back-off. Never empty.
   */
  results: SessionResult[]
  /** The latest of the results, passing over a Deload week unless there is nothing else. */
  latest: SessionResult
  /**
   * The best Set on the current Progression step, which is that of the latest result, also from a
   * Session that did a harder one too, or in a Deload week. Added weight does not count.
   */
  best: SessionResult
}

export interface ExerciseProgress extends ProgressResults {
  exercise: Exercise
  /**
   * The results per range that it was done with, the last trained one first. Empty with less than two
   * ranges. A result without a range is in none of them.
   */
  ranges: (ProgressResults & { range: Range })[]
}

/** What one Session achieved on each Progression step, easiest step first. */
function resultsIn(
  session: Session,
  done: SessionExercise[],
  { measureType, ladder = [] }: Exercise,
): SessionResult[] {
  const byRung = new Map<number, SessionResult>()
  for (const { sets, addedWeight, step } of done) {
    // Reps and seconds cannot be compared.
    const values = sets.flatMap((set) => (set?.measureType === measureType ? [set.value] : []))
    if (values.length === 0) continue
    const rung = ladder.findIndex((each) => each.id === step)
    const other = byRung.get(rung)
    const result: SessionResult = {
      sessionId: session.id,
      startedAt: session.startedAt,
      value: Math.max(...values, other?.value ?? 0),
    }
    if (ladder[rung]) result.step = ladder[rung]
    if (session.deload) result.deload = true
    const heaviest = Math.max(addedWeight ?? 0, other?.addedWeight ?? 0)
    if (heaviest > 0) result.addedWeight = heaviest
    byRung.set(rung, result)
  }
  return [...byRung].sort(([a], [b]) => a - b).map(([, result]) => result)
}

/** What a Session did of an Exercise. */
interface Performed {
  session: Session
  /** An Exercise can come twice in one Session. */
  done: SessionExercise[]
}

/** Without the Deload weeks, unless there is nothing else. */
export function withoutDeload(results: SessionResult[]): SessionResult[] {
  const others = results.filter((result) => !result.deload)
  return others.length > 0 ? others : results
}

function resultsOf(performed: Performed[], exercise: Exercise): ProgressResults[] {
  const perSession = performed
    .map(({ session, done }) => resultsIn(session, done, exercise))
    .filter((steps) => steps.length > 0)
  if (perSession.length === 0) return []
  const results = perSession.map((steps) => steps.at(-1)!)
  const latest = withoutDeload(results).at(-1)!
  const best = perSession
    .flat()
    .filter((result) => result.step?.id === latest.step?.id)
    .reduce((top, result) => (result.value > top.value ? result : top))
  return [{ results, latest, best }]
}

export const rangeKey = ({ min, max }: Range) => `${min}-${max}`

/** The ranges that a Set was logged with, the last trained one first. */
function rangesIn(performed: Performed[], { measureType }: Exercise): Range[] {
  const inOrder = performed.flatMap(({ session, done }) =>
    done.flatMap((each) => {
      const range = rangeOf(session, each)
      const logged = loggedSets(each).some((set) => set.measureType === measureType)
      return range && logged ? [range] : []
    }),
  )
  const lastFirst = new Map<string, Range>()
  // Of two in one Session, the later one counts as trained last.
  for (const range of inOrder.toReversed()) {
    if (!lastFirst.has(rangeKey(range))) lastFirst.set(rangeKey(range), range)
  }
  return [...lastFirst.values()]
}

function progressOf(exercise: Exercise, oldestFirst: Session[]): ExerciseProgress[] {
  const performed = oldestFirst.map((session) => ({
    session,
    done: session.exercises.filter((each) => each.exerciseId === exercise.id),
  }))
  const ranges = rangesIn(performed, exercise)
  const byRange = (ranges.length > 1 ? ranges : []).flatMap((range) => {
    const ofRange = performed.map(({ session, done }) => ({
      session,
      done: done.filter((each) => {
        const planned = rangeOf(session, each)
        return planned && rangeKey(planned) === rangeKey(range)
      }),
    }))
    return resultsOf(ofRange, exercise).map((each) => ({ ...each, range }))
  })
  return resultsOf(performed, exercise).map((all) => ({ exercise, ...all, ranges: byRange }))
}

/** Those of the list itself: Archived ones are in a group of their own. */
export const notArchived = (progress: ExerciseProgress[]) =>
  progress.filter(({ exercise }) => !exercise.archived)

export const hasSteps = (results: SessionResult[]) => results.some((result) => result.step)

export const hasAddedWeight = (results: SessionResult[]) =>
  results.some((result) => result.addedWeight !== undefined)

/** The results in the stretches that were done on one Progression step: only those compare. */
export function stepRuns(results: SessionResult[]): SessionResult[][] {
  const runs: SessionResult[][] = []
  for (const result of results) {
    const run = runs.at(-1)
    if (run && run[0]!.step?.id === result.step?.id) run.push(result)
    else runs.push([result])
  }
  return runs
}

/** The progress of every Exercise that was logged, from the Sessions with the oldest first. */
export const progressFrom = (exercises: Exercise[], oldestFirst: Session[]): ExerciseProgress[] =>
  exercises.flatMap((exercise) => progressOf(exercise, oldestFirst))

/** Every logged Exercise, by name. `undefined` while loading. */
export function useProgress(): ExerciseProgress[] | undefined {
  const exercises = useExercises()
  const sessions = useSessions()
  if (!exercises || !sessions) return undefined
  return progressFrom(exercises, sessions.toReversed())
}
