import type { SessionExercise } from '../../data/sessions.ts'

/** Which place for a Set is on screen. */
export interface Position {
  /** The id of the Session exercise. */
  exercise: string
  set: number
}

/** Where an Exercise opens: at its first empty Set, else at its last one. */
export function placeIn({ id, sets }: SessionExercise): Position {
  const empty = sets.indexOf(null)
  return { exercise: id, set: empty === -1 ? Math.max(0, sets.length - 1) : empty }
}

/**
 * The next empty Set: later in this Exercise, else earlier in it, else in a later Exercise, else
 * in an earlier one. `undefined` when every Set is logged.
 */
export function nextEmpty(exercises: SessionExercise[], from?: Position): Position | undefined {
  const start = Math.max(
    0,
    exercises.findIndex((each) => each.id === from?.exercise),
  )
  for (const each of [...exercises.slice(start), ...exercises.slice(0, start)]) {
    const after = each.id === from?.exercise ? from.set : -1
    const later = each.sets.findIndex((set, index) => set === null && index > after)
    const set = later === -1 ? each.sets.indexOf(null) : later
    if (set !== -1) return { exercise: each.id, set }
  }
  return undefined
}

/** Where to carry on in a Session with at least one Exercise. */
export const startPlace = (exercises: SessionExercise[]) =>
  nextEmpty(exercises) ?? placeIn(exercises.at(-1)!)

export const isPlace = (exercises: SessionExercise[], { exercise }: Position) =>
  exercises.some((each) => each.id === exercise)
