import type { MeasureType } from '../../data/exercises.ts'
import type { Prescription, Range } from '../../data/routines.ts'
import { measureTypes } from './measureTypes.ts'

const describeRange = ({ min, max }: Range) => (min === max ? `${min}` : `${min}–${max}`)

/** Such as "3–4 × 6–8" or "3 × 10 s". */
export function describeDose({ sets, amount }: Prescription, measureType: MeasureType) {
  return `${describeRange(sets)} × ${describeRange(amount)}${measureTypes[measureType].suffix}`
}

/** The planned rest and tempo, such as "Rest 90–120 s · Tempo 3010". Empty without either. */
export function describeRestAndTempo({ rest, tempo }: Prescription) {
  return [rest && `Rest ${describeRange(rest)} s`, tempo && `Tempo ${tempo}`]
    .filter(Boolean)
    .join(' · ')
}
