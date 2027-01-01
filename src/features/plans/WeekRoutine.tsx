import { ChevronRight } from 'lucide-react'
import { useId } from 'react'
import type { Exercise } from '../../data/exercises.ts'
import { setsOfWeek } from '../../data/plans.ts'
import type { Prescription, Routine } from '../../data/routines.ts'
import { describeDose, describeRange } from '../../domain-ui/dose.ts'
import { RoutineBadge } from '../../domain-ui/RoutineBadge.tsx'
import { paths } from '../../domain-ui/routes.ts'
import { Card } from '../../ui/Card.tsx'
import { ListLink } from '../../ui/ListLink.tsx'
import { Stepper } from '../../ui/Stepper.tsx'

/** A Routine of a Plan as it is in one week, with the Sets of that week to change. */
export function WeekRoutine({
  routine,
  exercises,
  week,
  deload,
  done,
  onStep,
}: {
  routine: Routine
  exercises: Map<string, Exercise>
  week: number
  deload: boolean
  done: boolean
  onStep: (prescription: Prescription, by: 1 | -1) => void
}) {
  const titleId = useId()
  return (
    <Card as="section" aria-labelledby={titleId} data-routine-colour={routine.colour}>
      <ListLink to={paths.routine(routine.id)} row>
        <RoutineBadge icon={routine.icon} colour={routine.colour} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span id={titleId} className="text-lg font-bold break-words">
            {routine.name}
          </span>
          {done && <span className="text-muted">Done this week</span>}
        </span>
        <ChevronRight aria-hidden className="size-5 shrink-0" />
      </ListLink>
      <ul className="divide-y divide-edge pb-2">
        {routine.prescriptions.map((prescription) => {
          const exercise = exercises.get(prescription.exerciseId)
          if (!exercise) return null
          const sets = setsOfWeek(prescription, week, deload)
          return (
            <li
              key={prescription.id}
              className="flex flex-wrap items-center justify-between gap-x-2 px-4 py-1"
            >
              <span className="flex min-w-32 flex-1 flex-col">
                <span className="font-bold break-words">{exercise.name}</span>
                <span className="text-sm text-muted">
                  {describeDose({ ...prescription, sets }, exercise)}
                </span>
              </span>
              <Stepper
                label={`sets of ${exercise.name} in week ${week}`}
                value={sets.min}
                text={describeRange(sets)}
                min={1}
                onChange={(value) => {
                  if (value !== sets.min) onStep(prescription, value > sets.min ? 1 : -1)
                }}
              />
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
