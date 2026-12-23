import type { Exercise, ProgressionStep } from './exercises.ts'
import type { StepRange } from './routines.ts'

/**
 * The two ends of a planned range, the easier one first as the ladder is now ordered. Empty when
 * neither end is on it.
 */
export function stepEnds(
  ladder: Exercise['ladder'] = [],
  range: StepRange | undefined,
): ProgressionStep[] {
  return ladder.filter((step) => step.id === range?.from || step.id === range?.to)
}
