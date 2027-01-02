import { clsx } from 'clsx'
import { Feather } from 'lucide-react'
import type { Exercise, MeasureType } from '../../data/exercises.ts'
import type { DoneOn } from '../../data/lastTime.ts'
import type { Prescription } from '../../data/routines.ts'
import type { SessionExercise } from '../../data/sessions.ts'
import { describeAddedWeight } from '../../domain-ui/describeSession.ts'
import { describeDose, describeRestAndTempo } from '../../domain-ui/dose.ts'
import { describeValues } from '../../domain-ui/measureTypes.ts'
import { describeRpe } from './describeRpe.ts'

/** What was planned for this Exercise, and what the same Set was last time. */
export function PlannedDose({
  prescription,
  exercise,
  lastTime,
  last,
  on,
  measureType,
  deload,
  compact,
}: {
  prescription: Prescription | undefined
  exercise: Exercise
  lastTime: number | undefined
  /** Last time itself, whose step and weight are named when they were other ones. */
  last: SessionExercise | undefined
  /** What the next Set is done on. */
  on: DoneOn
  measureType: MeasureType
  /** A Session of the Deload week says to go lighter. */
  deload: boolean | undefined
  /** On one line, to give the Rest timer room. */
  compact: boolean
}) {
  const restAndTempo = prescription ? describeRestAndTempo(prescription) : []
  // Apart on a compact screen, so that a tempo in words does not take the rest onto its own line.
  const restLines = compact ? restAndTempo : [restAndTempo.join(' · ')].filter(Boolean)
  const otherStep =
    last?.step !== on.step ? exercise.ladder?.find((step) => step.id === last?.step) : undefined
  const otherWeight = last && (last.addedWeight ?? 0) !== (on.addedWeight ?? 0)
  return (
    <div
      data-log="dose"
      className={clsx(
        'text-center text-muted',
        compact && 'flex flex-wrap justify-center gap-x-3 text-sm',
      )}
    >
      {deload && (
        <p className="flex items-center justify-center gap-2">
          <Feather aria-hidden className="size-5 shrink-0" />
          Deload week: go lighter too
        </p>
      )}
      {prescription && <p>{describeDose(prescription, exercise)}</p>}
      {restLines.map((line) => (
        <p key={line}>{line}</p>
      ))}
      {lastTime !== undefined && (
        <p>
          {[
            `Last time: ${describeValues([lastTime], measureType)}`,
            otherStep?.name,
            otherWeight && describeAddedWeight(last.addedWeight ?? 0),
            last?.rpe !== undefined && describeRpe(last.rpe),
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      )}
    </div>
  )
}
