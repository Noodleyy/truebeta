import { compareMeasurements } from '../../data/compareMeasurements.ts'
import type { PancakeMeasurement } from '../../data/measurements.ts'
import { describeComparison } from './describeComparison.ts'

/** How it compares with the one before it by date, when there is something to say. */
export function Compared({
  measurement,
  measurements,
}: {
  measurement: PancakeMeasurement
  /** All of them, the oldest first. */
  measurements: PancakeMeasurement[]
}) {
  const before = measurements[measurements.findIndex(({ id }) => id === measurement.id) - 1]
  const comparison = before && compareMeasurements(measurement, before)
  return comparison ? <p>{describeComparison(comparison)}</p> : null
}
