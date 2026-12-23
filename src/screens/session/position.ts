import type { SessionExercise } from '../../data/sessions.ts'

/** Which place for a Set is on screen. */
export interface Position {
  exercise: number
  set: number
}

/**
 * The next empty Set: later in this Exercise, else earlier in it, else in a later Exercise, else
 * in an earlier one. `undefined` when every Set is logged.
 */
export function nextEmpty(
  exercises: SessionExercise[],
  from: Position = { exercise: 0, set: -1 },
): Position | undefined {
  const order = [
    ...exercises.map((_, index) => index).slice(from.exercise),
    ...exercises.map((_, index) => index).slice(0, from.exercise),
  ]
  for (const exercise of order) {
    const sets = exercises[exercise]!.sets
    const after = exercise === from.exercise ? from.set : -1
    const later = sets.findIndex((set, index) => set === null && index > after)
    const set = later === -1 ? sets.indexOf(null) : later
    if (set !== -1) return { exercise, set }
  }
  return undefined
}
