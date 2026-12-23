import { useExercises, type Exercise } from './exercises.ts'
import { useSessions, type Session } from './sessions.ts'

/** What one Session achieved for an Exercise: its best Set, in reps or seconds. */
export interface SessionResult {
  sessionId: string
  startedAt: number
  value: number
}

export interface ExerciseProgress {
  exercise: Exercise
  /** One per Session that logged a Set of it, oldest first. Never empty. */
  results: SessionResult[]
}

function resultsOf(exercise: Exercise, sessions: Session[]): SessionResult[] {
  return sessions
    .flatMap((session) => {
      // An Exercise can come twice in one Session.
      const values = session.exercises
        .filter((each) => each.exerciseId === exercise.id)
        .flatMap((each) => each.sets)
        // Reps and seconds cannot be compared.
        .flatMap((set) => (set?.measureType === exercise.measureType ? [set.value] : []))
      return values.length === 0
        ? []
        : [{ sessionId: session.id, startedAt: session.startedAt, value: Math.max(...values) }]
    })
    .sort((a, b) => a.startedAt - b.startedAt)
}

/** Every logged Exercise, by name. `undefined` while loading. */
export function useProgress(): ExerciseProgress[] | undefined {
  const exercises = useExercises()
  const sessions = useSessions()
  if (!exercises || !sessions) return undefined
  return exercises
    .map((exercise) => ({ exercise, results: resultsOf(exercise, sessions) }))
    .filter(({ results }) => results.length > 0)
}
