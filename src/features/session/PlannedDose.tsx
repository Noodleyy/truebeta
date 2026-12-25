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
}: {
  prescription: Prescription | undefined
  exercise: Exercise
  lastTime: number | undefined
  lastRpe: number | undefined
  measureType: MeasureType
}) {
  const restAndTempo = prescription && describeRestAndTempo(prescription)
  return (
    <div className="text-center text-muted">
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
