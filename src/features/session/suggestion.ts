import type { MeasureType } from '../../data/exercises.ts'
import type { Range } from '../../data/routines.ts'
import type { SessionExercise } from '../../data/sessions.ts'
import { measureTypes } from '../../domain-ui/measureTypes.ts'

/**
 * What the large number starts from (docs/screens.md): last time's value for the same Set,
 * otherwise last time's final Set, otherwise the low end of the Prescription. `hint` is last
 * time's value for this very Set.
 */
export function suggest(
  lastSets: SessionExercise['sets'],
  index: number,
  measureType: MeasureType,
  amount?: Range,
): { value: number; hint?: number } {
  const valueOf = (set: SessionExercise['sets'][number] | undefined) =>
    set?.measureType === measureType ? set.value : undefined
  const hint = valueOf(lastSets[index])
  const final = valueOf(lastSets.findLast((set) => set !== null))
  const value = hint ?? final ?? amount?.min ?? measureTypes[measureType].defaultAmount
  return hint === undefined ? { value } : { value, hint }
}

/** One up or down from the number on screen, or from the suggestion without one. Never below 1. */
export const stepped = (value: number | undefined, suggestion: number, by: 1 | -1) =>
  String(Math.max(1, (value ?? suggestion) + by))
