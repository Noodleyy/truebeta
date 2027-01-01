import type { BestSet, ExerciseChange } from '../data/cycleChanges.ts'
import type { MeasureType } from '../data/exercises.ts'
import { describeAddedWeight } from './describeSession.ts'
import { describeAmount } from './dose.ts'
import { measureTypes, unitOf } from './measureTypes.ts'

/** Such as "Tuck 8 s" or "10 kg × 8". */
function describeBest({ value, step, addedWeight }: BestSet, measureType: MeasureType) {
  const amount = addedWeight
    ? `${describeAddedWeight(addedWeight)} × ${value}${measureTypes[measureType].suffix}`
    : `${value}${unitOf(measureType)}`
  return step ? `${step.name} ${amount}` : amount
}

/** What changed in a Cycle, a row per Exercise and range. Without a verdict. */
export function WhatChanged({ changes }: { changes: ExerciseChange[] }) {
  if (changes.length === 0) {
    return <p className="px-4 py-3 text-muted">Nothing logged before the Deload week.</p>
  }
  return (
    <ul className="divide-y divide-edge">
      {changes.map(({ exercise, range, first, last }) => {
        const before = describeBest(first, exercise.measureType)
        const after = last && describeBest(last, exercise.measureType)
        return (
          <li
            key={`${exercise.id} ${range?.min} ${range?.max}`}
            className="flex flex-col px-4 py-2"
          >
            <span className="font-bold break-words">{exercise.name}</span>
            {range && (
              <span className="text-sm text-muted">
                {describeAmount(range, exercise.measureType)}
              </span>
            )}
            <span className="break-words tabular-nums">
              {after === undefined ? (
                before
              ) : after === before ? (
                'same'
              ) : (
                <>
                  {before} <span aria-hidden>→</span>
                  <span className="sr-only">to</span> {after}
                </>
              )}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
