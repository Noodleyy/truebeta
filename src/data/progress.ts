import { useExercises, type Exercise, type ProgressionStep } from './exercises.ts'
import { useSessions, type Session, type SessionExercise } from './sessions.ts'

/** What one Session achieved for an Exercise on one Progression step: its best Set. */
export interface SessionResult {
  sessionId: string
  startedAt: number
  /** In reps or seconds. */
  value: number
  /** Left out for Sets that were done without one. */
  step?: ProgressionStep
  /** In kg, as used for that Set. Left out without any. */
  addedWeight?: number
}

export interface ExerciseProgress {
  exercise: Exercise
  /**
   * One per Session that logged a Set of it, oldest first. A Session with more than one
   * Progression step of it gives one per step, the easiest first. Never empty.
   */
  results: SessionResult[]
}

/** The best Set of each Progression step in one Session, easiest step first. */
function resultsIn(session: Session, { id, measureType, ladder = [] }: Exercise): SessionResult[] {
  const rung = (step: string | undefined) => ladder.findIndex((each) => each.id === step)
  const best = new Map<number, SessionResult>()
  // An Exercise can come twice in one Session.
  const done: SessionExercise[] = session.exercises.filter((each) => each.exerciseId === id)
  for (const { sets, addedWeight, step } of done) {
    for (const set of sets) {
      // Reps and seconds cannot be compared.
      if (set?.measureType !== measureType) continue
      const at = rung(step)
      const other = best.get(at)
      const better =
        !other ||
        set.value > other.value ||
        // Of two equal Sets, the heavier one.
        (set.value === other.value && (addedWeight ?? 0) > (other.addedWeight ?? 0))
      if (!better) continue
      const result: SessionResult = {
        sessionId: session.id,
        startedAt: session.startedAt,
        value: set.value,
      }
      if (ladder[at]) result.step = ladder[at]
      if (addedWeight !== undefined) result.addedWeight = addedWeight
      best.set(at, result)
    }
  }
  return [...best].sort(([a], [b]) => a - b).map(([, result]) => result)
}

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

/**
 * The best Set on the current Progression step, which is that of the latest result. Added weight
 * does not count.
 */
export function bestResult(results: SessionResult[]): SessionResult {
  const step = results.at(-1)!.step?.id
  return results
    .filter((result) => result.step?.id === step)
    .reduce((best, result) => (result.value > best.value ? result : best))
}

/** Every logged Exercise, by name. `undefined` while loading. */
export function useProgress(): ExerciseProgress[] | undefined {
  const exercises = useExercises()
  const sessions = useSessions()
  if (!exercises || !sessions) return undefined
  const oldestFirst = sessions.toReversed()
  return exercises
    .map((exercise) => ({
      exercise,
      results: oldestFirst.flatMap((session) => resultsIn(session, exercise)),
    }))
    .filter(({ results }) => results.length > 0)
}
