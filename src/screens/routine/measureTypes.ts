import { Repeat, Timer, type LucideIcon } from 'lucide-react'
import type { MeasureType } from '../../data/exercises.ts'

/** Everything the Routine screens show or assume per Measure type. */
export const measureTypes: Record<
  MeasureType,
  { label: string; Icon: LucideIcon; suffix: string; defaultAmount: number }
> = {
  reps: { label: 'Reps', Icon: Repeat, suffix: '', defaultAmount: 5 },
  seconds: { label: 'Seconds', Icon: Timer, suffix: ' s', defaultAmount: 10 },
}

/** Such as "5 · 4 reps" or "10 s". */
export function describeValues(values: number[], measureType: MeasureType) {
  const { suffix, label } = measureTypes[measureType]
  return `${values.join(' · ')}${suffix || ` ${label.toLowerCase()}`}`
}
