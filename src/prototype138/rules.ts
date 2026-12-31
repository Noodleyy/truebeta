/* eslint-disable */
// PROTOTYPE for ticket 138, throwaway. The rules of tickets 134 and 135, worked out from the Sessions.
import type { Exercise, MeasureType, ProgressionStep } from '../data/exercises.ts'
import type { Prescription, Range } from '../data/routines.ts'
import { loggedSets, type Session, type SessionExercise } from '../data/sessions.ts'
import { describeValues } from '../domain-ui/measureTypes.ts'
import type { Mode } from './state.ts'

export interface Hint {
  up: boolean
  /** What it suggests. Without either, only that it is time to make it harder. */
  step?: ProgressionStep
  weight?: number
  from: { step?: string | undefined; weight: number }
  fromName: string
  /** Of the last 2 Sessions, the older one first. */
  done: string
  amount: Range
  measureType: MeasureType
}
interface Entry {
  at: number
  uses: { done: SessionExercise; planned: Prescription }[]
}

const sameRange = (a: Range, b: Range) => a.min === b.min && a.max === b.max

export function entriesOf(
  sessions: Session[],
  isDeload: (id: string) => boolean,
  exerciseId: string,
  amount: Range,
  before: number,
): Entry[] {
  return sessions
    .filter((s) => s.startedAt < before && !isDeload(s.id))
    .sort((a, b) => b.startedAt - a.startedAt)
    .flatMap((s) => {
      const uses = s.exercises.flatMap((done) => {
        const planned = s.prescriptions.find((p) => p.id === done.prescriptionId)
        return done.exerciseId === exerciseId &&
          planned &&
          sameRange(planned.amount, amount) &&
          loggedSets(done).length > 0
          ? [{ done, planned }]
          : []
      })
      return uses.length > 0 ? [{ at: s.startedAt, uses }] : []
    })
}

/** What the other Sets have to reach: the upper half of the range. */
export const upperHalf = ({ min, max }: Range) => min + Math.ceil((max - min) / 2)

const plannedValues = ({ done, planned }: Entry['uses'][number]) =>
  Array.from({ length: planned.sets.min }, (_, i) => done.sets[i]?.value)

const reached = (entry: Entry, mode: Mode, amount: Range) =>
  entry.uses.every((use) => {
    const values = plannedValues(use)
    if (values.some((v) => v === undefined)) return false
    const low = Math.min(...(values as number[]))
    const high = Math.max(...(values as number[]))
    return mode === 'every' ? low >= amount.max : high >= amount.max && low >= upperHalf(amount)
  })
const below = (entry: Entry, amount: Range) =>
  entry.uses.some((use) => plannedValues(use).some((v) => v !== undefined && v < amount.min))

export const kgName = (kg: number) => (kg > 0 ? `${kg} kg` : 'no added weight')

export function hintFor({
  entries,
  exercise,
  amount,
  mode,
  kg,
  now,
  lastDone,
}: {
  entries: Entry[]
  exercise: Exercise
  amount: Range
  mode: Mode
  kg: number
  now: number
  /** The latest time with the Exercise, the Deload week included. */
  lastDone: number
}): Hint | undefined {
  if (mode === 'off' || entries.length < 2) return undefined
  const two = [entries[1]!, entries[0]!]
  const last = two[1]!.uses.at(-1)!.done
  const weight = last.addedWeight ?? 0
  const all = two.flatMap((e) => e.uses.map((u) => u.done))
  if (all.some((d) => d.step !== last.step || (d.addedWeight ?? 0) !== weight)) return undefined

  const ladder = exercise.ladder ?? []
  const place = ladder.findIndex((s) => s.id === last.step)
  const base = {
    from: { step: last.step, weight },
    fromName: weight > 0 || place < 0 ? kgName(weight) : ladder[place]!.name,
    done: two
      .map((e) =>
        loggedSets(e.uses.at(-1)!.done)
          .map((s) => s.value)
          .join(' · '),
      )
      .join(' and ')
      .concat(describeValues([], exercise.measureType)),
    amount,
    measureType: exercise.measureType,
  }
  const stepTo = (at: number) => (place >= 0 ? ladder[at] : undefined)

  if (two.every((e) => reached(e, mode, amount))) {
    if (now - lastDone > 14 * 86_400_000) return undefined
    if (weight > 0) return { ...base, up: true, weight: weight + kg }
    const step = stepTo(place + 1)
    if (step) return { ...base, up: true, step }
    if (!exercise.noAddedWeight) return { ...base, up: true, weight: kg }
    return { ...base, up: true }
  }
  if (two.every((e) => below(e, amount))) {
    if (weight > 0) return { ...base, up: false, weight: Math.max(0, weight - kg) }
    const step = stepTo(place - 1)
    if (step) return { ...base, up: false, step }
  }
  return undefined
}
