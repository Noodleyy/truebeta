import type { Exercise, MeasureType } from '../../data/exercises.ts'
import type { DoneOn } from '../../data/lastTime.ts'
import type { ProgressHint } from '../../data/progressHint.ts'
import type { Range } from '../../data/routines.ts'
import { describeAddedWeight } from '../../domain-ui/describeSession.ts'
import { describeValues } from '../../domain-ui/measureTypes.ts'

const describeWeight = (kg: number) => (kg === 0 ? 'no weight' : describeAddedWeight(kg))

const stepName = (ladder: Exercise['ladder'], { step }: DoneOn) =>
  ladder?.find(({ id }) => id === step)?.name

/** Why there is a hint, such as "Last 2 times: 12 · 11 and 12 · 12 reps". */
export function describeReason(
  { direction, done }: ProgressHint,
  range: Range,
  measureType: MeasureType,
) {
  const [older, newer] = done as [number[], number[]]
  const why = direction === 'up' ? 'Last 2 times' : `Below ${range.min} the last 2 times`
  return `${why}: ${older.join(' · ')} and ${describeValues(newer, measureType)}`
}

/**
 * The second half of the button: what it shows, what it does, and what the way back is called. `on`
 * is what the next Set is done on before accepting.
 */
export function describeOffer(
  { direction, to }: ProgressHint & { to: object },
  on: DoneOn,
  { ladder }: Exercise,
) {
  if ('step' in to) {
    const from = stepName(ladder, on)
    const { name } = to.step
    return {
      target: name,
      action: `${direction === 'up' ? 'Go to' : 'Go back to'} ${name}`,
      back: `Back to ${from}`,
    }
  }
  const from = on.addedWeight ?? 0
  const kg = to.addedWeight
  return {
    // The name of the button has to hold what it shows (WCAG 2.5.3).
    target: kg === 0 ? 'weight off' : describeAddedWeight(kg),
    action:
      kg === 0
        ? 'Take the weight off'
        : from === 0
          ? `Add ${describeWeight(kg)}`
          : `Go to ${describeWeight(kg)}`,
    back: `Back to ${describeWeight(from)}`,
  }
}

/** What comes next time, such as "Tuck → Advanced tuck" or "Time to make it harder". */
export function describeNext({ to }: ProgressHint, on: DoneOn, { ladder }: Exercise) {
  if (!to) return 'Time to make it harder'
  if ('step' in to) return `${stepName(ladder, on)} → ${to.step.name}`
  return `${describeWeight(on.addedWeight ?? 0)} → ${describeWeight(to.addedWeight)}`
}
