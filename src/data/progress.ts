import { useExercises, type Exercise, type ProgressionStep } from './exercises.ts'
import { useSessions, type Session, type SessionExercise } from './sessions.ts'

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
}

export interface ExerciseProgress {
  exercise: Exercise
  /**
   * One per Session that logged a Set of it, oldest first, on the hardest Progression step done in
   * that Session: an easier one next to it is a warm-up or back-off. Never empty.
   */
  results: SessionResult[]
  /**
   * The best Set on the current Progression step, which is that of the latest result, also from a
   * Session that did a harder one too. Added weight does not count.
   */
  best: SessionResult
}

/** What one Session achieved on each Progression step, easiest step first. */
function resultsIn(session: Session, { id, measureType, ladder = [] }: Exercise): SessionResult[] {
  const byRung = new Map<number, SessionResult>()
  // An Exercise can come twice in one Session.
  const done: SessionExercise[] = session.exercises.filter((each) => each.exerciseId === id)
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
    const heaviest = Math.max(addedWeight ?? 0, other?.addedWeight ?? 0)
    if (heaviest > 0) result.addedWeight = heaviest
    byRung.set(rung, result)
  }
  return [...byRung].sort(([a], [b]) => a - b).map(([, result]) => result)
}

function progressOf(exercise: Exercise, oldestFirst: Session[]): ExerciseProgress[] {
  const perSession = oldestFirst
    .map((session) => resultsIn(session, exercise))
    .filter((steps) => steps.length > 0)
  if (perSession.length === 0) return []
  const results = perSession.map((steps) => steps.at(-1)!)
  const current = results.at(-1)!.step?.id
  const best = perSession
    .flat()
    .filter((result) => result.step?.id === current)
    .reduce((top, result) => (result.value > top.value ? result : top))
  return [{ exercise, results, best }]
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

/** Every logged Exercise, by name. `undefined` while loading. */
export function useProgress(): ExerciseProgress[] | undefined {
  const exercises = useExercises()
  const sessions = useSessions()
  if (!exercises || !sessions) return undefined
  const oldestFirst = sessions.toReversed()
  return exercises.flatMap((exercise) => progressOf(exercise, oldestFirst))
}
