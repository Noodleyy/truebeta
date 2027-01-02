// How a Pancake measurement compares with the one before it: Touch points go first, then the angle.
import type { PancakeMeasurement, TouchPoint } from './measurements.ts'

export type Comparison =
  | { result: 'deeperByTouch' }
  | { result: 'deeper'; degrees: number }
  | { result: 'same' }
  | { result: 'less' }

/** A difference of more than this many degrees counts. */
const about = 5

/** Nothing below the head, and the head below the chest and the belly. */
const touchLevel: Record<TouchPoint, number> = {
  forehead: 1,
  nose: 1,
  chin: 1,
  chest: 2,
  belly: 2,
}

type Measured = Pick<PancakeMeasurement, 'angle' | 'touchPoints'>

const levelOf = ({ touchPoints }: Measured) =>
  Math.max(0, ...touchPoints.map((each) => touchLevel[each]))

/** `undefined` when there is nothing to say. */
export function compareMeasurements(now: Measured, before: Measured): Comparison | undefined {
  const byTouch = levelOf(now) - levelOf(before)
  if (byTouch !== 0) return { result: byTouch > 0 ? 'deeperByTouch' : 'less' }
  if (now.angle === undefined || before.angle === undefined) return undefined
  const degrees = before.angle - now.angle
  if (Math.abs(degrees) <= about) return { result: 'same' }
  return degrees > 0 ? { result: 'deeper', degrees } : { result: 'less' }
}
