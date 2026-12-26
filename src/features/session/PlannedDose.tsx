import { clsx } from 'clsx'
import type { Exercise, MeasureType } from '../../data/exercises.ts'
import type { Prescription } from '../../data/routines.ts'
import { describeDose, describeRestAndTempo } from '../../domain-ui/dose.ts'
import { describeValues } from '../../domain-ui/measureTypes.ts'
import { describeRpe } from './describeRpe.ts'

/** What was planned for this Exercise, and what the same Set was last time. */
export function PlannedDose({
  prescription,
  exercise,
  lastTime,
  lastRpe,
  measureType,
  compact,
}: {
  prescription: Prescription | undefined
  exercise: Exercise
  lastTime: number | undefined
  lastRpe: number | undefined
  measureType: MeasureType
  /** On one line, to give the Rest timer room. */
  compact: boolean
}) {
  const restAndTempo = prescription && describeRestAndTempo(prescription)
  return (
    <div
      data-log="dose"
      className={clsx(
        'text-center text-muted',
        compact && 'flex flex-wrap justify-center gap-x-3 text-sm',
      )}
    >
      {prescription && <p>{describeDose(prescription, exercise)}</p>}
      {restAndTempo && <p>{restAndTempo}</p>}
      {lastTime !== undefined && (
        <p>
          {[
            `Last time: ${describeValues([lastTime], measureType)}`,
            lastRpe !== undefined && describeRpe(lastRpe),
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      )}
    </div>
  )
}
