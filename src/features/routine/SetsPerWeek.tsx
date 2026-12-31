import { clsx } from 'clsx'
import { Feather, Minus, Plus } from 'lucide-react'
import { setsOfWeek, withSetsOfWeek } from '../../data/plans.ts'
import type { Prescription, Range } from '../../data/routines.ts'
import { describeRange } from '../../domain-ui/dose.ts'
import { IconButton } from '../../ui/Button.tsx'

/** One more or one fewer at both ends, never below 1. */
const moved = ({ min, max }: Range, by: 1 | -1) => ({
  min: Math.max(1, min + by),
  max: Math.max(1, max + by),
})

/** The number of Sets of each week of a Plan, side by side. The last one is the Deload week. */
export function SetsPerWeek({
  prescription,
  weeks,
  currentWeek,
  onChange,
}: {
  prescription: Prescription
  weeks: number
  currentWeek: number | undefined
  onChange: (changed: Prescription) => void
}) {
  return (
    <fieldset>
      <legend className="mb-1 text-muted">Sets per week</legend>
      <div className="flex justify-between gap-0.5">
        {Array.from({ length: weeks }, (_, at) => {
          const week = at + 1
          const deload = week === weeks
          const sets = setsOfWeek(prescription, week, deload)
          const change = (by: 1 | -1) =>
            onChange(withSetsOfWeek(prescription, week, moved(sets, by)))
          return (
            <div
              key={week}
              role="group"
              aria-label={deload ? `Week ${week}, Deload` : `Week ${week}`}
              aria-current={week === currentWeek || undefined}
              className={clsx(
                'flex min-w-0 flex-1 flex-col items-center gap-1 rounded-2xl py-1',
                week === currentWeek && 'inset-ring-2 inset-ring-accent',
              )}
            >
              <span aria-hidden className="flex h-6 items-center text-sm text-muted">
                {deload ? <Feather className="size-4" /> : week}
              </span>
              <IconButton
                name={`More sets in week ${week}`}
                Icon={Plus}
                className="min-w-11!"
                onClick={() => change(1)}
              />
              <output
                aria-label={`Sets in week ${week}`}
                className="text-xl font-bold tabular-nums"
              >
                {describeRange(sets)}
              </output>
              <IconButton
                name={`Fewer sets in week ${week}`}
                Icon={Minus}
                className="min-w-11!"
                aria-disabled={sets.max === 1}
                onClick={() => change(-1)}
              />
            </div>
          )
        })}
      </div>
    </fieldset>
  )
}
