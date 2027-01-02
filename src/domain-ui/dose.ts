import type { Exercise } from '../data/exercises.ts'
import { stepEnds } from '../data/ladder.ts'
import type { Prescription, Range } from '../data/routines.ts'
import { tenseWordOf } from '../data/stretches.ts'
import { describeTempo } from '../data/tempo.ts'
import { measureTypes, unitOf } from './measureTypes.ts'

export const describeRange = ({ min, max }: Range) => (min === max ? `${min}` : `${min}–${max}`)

/** A planned amount, such as "8–12 reps" or "10 s". */
export function describeAmount(amount: Range, measureType: Exercise['measureType']) {
  return `${describeRange(amount)}${unitOf(measureType)}`
}

/**
 * Such as "3–4 × 6–8" or "3 × 10 s · Tuck–Straddle", and with tensing and relaxing
 * "3 × 3 reps · 5 s pull, 5 s relax".
 */
export function describeDose(
  { sets, amount, step, tensing }: Prescription,
  exercise: Pick<Exercise, 'measureType' | 'ladder' | 'stretch'>,
) {
  const { suffix } = measureTypes[exercise.measureType]
  const steps = stepEnds(exercise.ladder, step)
    .map((each) => each.name)
    .join('–')
  // With tensing and relaxing the reps are named, as each takes the seconds of both.
  const unit = tensing ? unitOf(exercise.measureType) : suffix
  return [
    `${describeRange(sets)} × ${describeRange(amount)}${unit}`,
    tensing && `${tensing.tense} s ${tenseWordOf(exercise)}, ${tensing.relax} s relax`,
    steps,
  ]
    .filter(Boolean)
    .join(' · ')
}

/** The planned rest and tempo, such as ["Rest 90–120 s", "3 s down, 1 s up"]. */
export function describeRestAndTempo({ rest, tempo }: Prescription) {
  return [rest && `Rest ${describeRange(rest)} s`, tempo && describeTempo(tempo)].filter(
    (part) => part !== undefined && part !== '',
  )
}
