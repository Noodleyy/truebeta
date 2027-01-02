import type { Exercise } from '../data/exercises.ts'
import { stepEnds } from '../data/ladder.ts'
import type { Prescription, Range } from '../data/routines.ts'
import { describeTempo } from '../data/tempo.ts'
import { measureTypes, unitOf } from './measureTypes.ts'

export const describeRange = ({ min, max }: Range) => (min === max ? `${min}` : `${min}–${max}`)

/** A planned amount, such as "8–12 reps" or "10 s". */
export function describeAmount(amount: Range, measureType: Exercise['measureType']) {
  return `${describeRange(amount)}${unitOf(measureType)}`
}

/** Such as "3–4 × 6–8" or "3 × 10 s · Tuck–Straddle". */
export function describeDose(
  { sets, amount, step }: Prescription,
  exercise: Pick<Exercise, 'measureType' | 'ladder'>,
) {
  const { suffix } = measureTypes[exercise.measureType]
  const steps = stepEnds(exercise.ladder, step)
    .map((each) => each.name)
    .join('–')
  return [`${describeRange(sets)} × ${describeRange(amount)}${suffix}`, steps]
    .filter(Boolean)
    .join(' · ')
}

/** The planned rest and tempo, such as ["Rest 90–120 s", "3 s down, 1 s up"]. */
export function describeRestAndTempo({ rest, tempo }: Prescription) {
  return [rest && `Rest ${describeRange(rest)} s`, tempo && describeTempo(tempo)].filter(
    (part) => part !== undefined && part !== '',
  )
}
