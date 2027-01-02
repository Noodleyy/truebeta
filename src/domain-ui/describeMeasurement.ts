import type { PancakeMeasurement, TouchPoint } from '../data/measurements.ts'
import { capitalize } from '../ui/capitalize.ts'

/** With a real minus sign, whichever minus was typed. */
export const withMinus = (text: string) => text.replaceAll('-', '−')

/** A Pancake angle, with a real minus sign. */
export const describeAngle = (angle: number) => withMinus(`${angle}°`)

/** Such as "Chest and belly on the floor". */
function describeTouch(touchPoints: TouchPoint[]) {
  const words = new Intl.ListFormat('en-GB').format(touchPoints)
  return `${capitalize(words)} on the floor`
}

/** The angle, or what touches the floor without one. */
export const describeResult = ({ angle, touchPoints }: PancakeMeasurement) =>
  angle === undefined ? describeTouch(touchPoints) : describeAngle(angle)

const thisYear = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long' })
const anotherYear = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

/** Such as "3 January", with the year when that is not this one. */
export const measuredDay = ({ measuredAt }: PancakeMeasurement) =>
  (new Date(measuredAt).getFullYear() === new Date().getFullYear() ? thisYear : anotherYear).format(
    measuredAt,
  )

/** Such as "79° on 3 January". */
export const describeLatest = (measurement: PancakeMeasurement) =>
  `${describeResult(measurement)} on ${measuredDay(measurement)}`
