import type { Exercise } from '../../data/exercises.ts'
import { stepEnds } from '../../data/ladder.ts'
import type { Prescription, Routine, RoutineFields } from '../../data/routines.ts'

/** The same values, in any order of keys. A key that holds `undefined` counts as left out. */
function isSame(a: unknown, b: unknown): boolean {
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return a === b
  const [left, right] = [a, b] as Record<string, unknown>[]
  const keys = new Set([...Object.keys(left!), ...Object.keys(right!)])
  return [...keys].every((key) => isSame(left![key], right![key]))
}

/**
 * The planned steps as the app shows them: in the order of the ladder, without one that was removed
 * from it. The panel writes them so without the athlete changing anything.
 */
function asShown(prescriptions: Prescription[], exercises: Exercise[]) {
  return prescriptions.map((each) => {
    const ladder = exercises.find((exercise) => exercise.id === each.exerciseId)?.ladder
    return {
      ...each,
      step: stepEnds(ladder, each.step).map((step) => step.id),
      // Stamped when the Routine is stored, so the draft lags behind.
      stepChosenAt: undefined,
      addedWeightChosenAt: undefined,
    }
  })
}

/** Whether saving these fields would leave the stored Routine as the athlete sees it. */
export function isUnchanged(fields: RoutineFields, stored: Routine, exercises: Exercise[]) {
  return isSame(
    { ...fields, prescriptions: asShown(fields.prescriptions, exercises) },
    {
      // Outer spaces of a name are never stored by the editor.
      name: stored.name.trim(),
      icon: stored.icon,
      colour: stored.colour,
      prescriptions: asShown(stored.prescriptions, exercises),
    },
  )
}
