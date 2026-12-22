import type { MeasureType } from '../../data/exercises.ts'
import type { Prescription, Range } from '../../data/routines.ts'
import { measureTypes } from './measureTypes.ts'

const describeRange = ({ min, max }: Range) => (min === max ? `${min}` : `${min}–${max}`)

/** Such as "3–4 × 6–8" or "3 × 10 s". */
export function describeDose({ sets, amount }: Prescription, measureType: MeasureType) {
  return `${describeRange(sets)} × ${describeRange(amount)}${measureTypes[measureType].suffix}`
}
