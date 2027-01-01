import { Repeat, Timer, type LucideIcon } from 'lucide-react'
import type { MeasureType } from '../data/exercises.ts'

/** Everything the screens show or assume per Measure type. */
export const measureTypes: Record<
  MeasureType,
  { label: string; Icon: LucideIcon; suffix: string; defaultAmount: number }
> = {
  reps: { label: 'Reps', Icon: Repeat, suffix: '', defaultAmount: 5 },
  seconds: { label: 'Seconds', Icon: Timer, suffix: ' s', defaultAmount: 10 },
}

/** What follows a number of this Measure type, such as " reps" or " s". */
export const unitOf = (measureType: MeasureType) =>
  measureTypes[measureType].suffix || ` ${measureTypes[measureType].label.toLowerCase()}`

/** Such as "5 · 4 reps" or "10 s". */
export function describeValues(values: number[], measureType: MeasureType) {
  return `${values.join(' · ')}${unitOf(measureType)}`
}
