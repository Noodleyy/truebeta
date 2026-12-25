import type { SessionExercise } from '../../data/sessions.ts'

/** Says to the log screen that the summary sent the athlete, and for which Session exercise. */
export interface FromSummary {
  fromSummary: true
  sessionExerciseId?: string
}

/** Says to the summary that the athlete has just finished the Session. */
export interface Finished {
  finished: true
}

/** For the way to the summary. Correcting from the summary is not finishing again. */
export const finishedState = (from: FromSummary | null): Finished | undefined =>
  from?.fromSummary ? undefined : { finished: true }

/** Which place for a Set is on screen. */
export interface Position {
  sessionExerciseId: string
  set: number
}

/** Where an Exercise opens: at its first empty Set, else at its last one. */
export function placeIn({ id, sets }: SessionExercise): Position {
  const empty = sets.indexOf(null)
  return { sessionExerciseId: id, set: empty === -1 ? Math.max(0, sets.length - 1) : empty }
}

/**
 * The next empty Set: later in this Exercise, else earlier in it, else in a later Exercise, else
 * in an earlier one. `undefined` when every Set is logged.
 */
export function nextEmpty(exercises: SessionExercise[], from?: Position): Position | undefined {
  const start = Math.max(
    0,
    exercises.findIndex((each) => each.id === from?.sessionExerciseId),
  )
  for (const each of [...exercises.slice(start), ...exercises.slice(0, start)]) {
    const after = each.id === from?.sessionExerciseId ? from.set : -1
    const later = each.sets.findIndex((set, index) => set === null && index > after)
    const set = later === -1 ? each.sets.indexOf(null) : later
    if (set !== -1) return { sessionExerciseId: each.id, set }
  }
  return undefined
}

/** Where to carry on in a Session with at least one Exercise. */
export const startPlace = (exercises: SessionExercise[]) =>
  nextEmpty(exercises) ?? placeIn(exercises.at(-1)!)

export const hasExerciseOf = (exercises: SessionExercise[], { sessionExerciseId }: Position) =>
  exercises.some((each) => each.id === sessionExerciseId)
