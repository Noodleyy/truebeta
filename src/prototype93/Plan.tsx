/* eslint-disable */
// PROTOTYPE for ticket 93, throwaway. What a Routine holds, in words.
import type { Exercise } from '../data/exercises.ts'
import type { Prescription } from '../data/routines.ts'
import { describeDose, describeRestAndTempo } from '../domain-ui/dose.ts'

const range = ({ min, max }: { min: number; max: number }) =>
  min === max ? `${min}` : `${min}–${max}`

export function PlanLines({ plan, exercise }: { plan: Prescription; exercise: Exercise }) {
  const weight = plan.addedWeight && !exercise.noAddedWeight && `+${range(plan.addedWeight)} kg`
  const more = [weight, describeRestAndTempo(plan)].filter(Boolean).join(' · ')
  return (
    <>
      <span className="text-muted">{describeDose(plan, exercise)}</span>
      {more && <span className="text-muted">{more}</span>}
    </>
  )
}

export function Ladder({ exercise }: { exercise: Exercise }) {
  if (!exercise.ladder) return null
  return (
    <span className="text-sm text-muted">
      Ladder: {exercise.ladder.map((s) => s.name).join(' → ')}
    </span>
  )
}
