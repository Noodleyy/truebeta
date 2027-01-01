// The Progress hint: whether the latest Sessions of an Exercise say to make it harder or a bit
// easier, and to what. A pure function over the records: nothing of it is stored.
import { dayOf } from './cycleRules.ts'
import type { Exercise, ProgressionStep } from './exercises.ts'
import { earlierSessions, isDone, type DoneOn } from './lastTime.ts'
import { isLive } from './live.ts'
import type { Prescription, Range } from './routines.ts'
import type { Session, SessionExercise } from './sessions.ts'

export interface ProgressHint {
  direction: 'up' | 'easier'
  /**
   * What it suggests, with 0 kg for no Added weight. Left out when there is nothing to suggest:
   * only that it is time to make it harder.
   */
  to?: { step: ProgressionStep } | { addedWeight: number }
  /** What the planned Sets of the 2 Sessions were, the older one first. */
  done: number[][]
}

/** After more calendar days than this without the Exercise it is a break. */
const breakDays = 14

/** By how much the weight of the Exercise goes up or down, in kg. */
const incrementOf = ({ weightIncrement = 2.5 }: Exercise) => weightIncrement

/** One Session exercise, with the places of its planned Sets. */
function plannedValues(session: Session, exercise: SessionExercise): (number | undefined)[] {
  const planned = session.prescriptions.find((each) => each.id === exercise.prescriptionId)
  return Array.from({ length: planned!.sets.min }, (_, index) => exercise.sets[index]?.value)
}

function reached(
  values: (number | undefined)[],
  { min, max }: Range,
  choice: 'nearTop' | 'everySet',
) {
  const done = values.filter((value) => value !== undefined)
  if (done.length < values.length) return false
  if (choice === 'everySet') return done.every((value) => value >= max)
  // One at the top, the others in the upper half.
  const upperHalf = min + Math.ceil((max - min) / 2)
  return done.some((value) => value >= max) && done.every((value) => value >= upperHalf)
}

/** Whether more than 14 days passed somewhere between `since` and `now` without the Exercise. */
function hadBreak(sessions: Session[], exerciseId: string, since: number, now: number) {
  const days = sessions
    .filter(
      (session) =>
        isLive(session) &&
        session.startedAt >= since &&
        session.startedAt < now &&
        session.exercises.some((each) => each.exerciseId === exerciseId && isDone(each)),
    )
    .map((session) => dayOf(session.startedAt))
    .sort((a, b) => a - b)
  return [...days, dayOf(now)].some(
    (day, index, all) => index > 0 && day - all[index - 1]! > breakDays,
  )
}

/** A weight without the rounding errors of adding. */
const kg = (value: number) => Math.round(value * 1000) / 1000

function harder(exercise: Exercise, { step, addedWeight = 0 }: DoneOn): ProgressHint['to'] {
  if (addedWeight > 0) return { addedWeight: kg(addedWeight + incrementOf(exercise)) }
  const ladder = exercise.ladder ?? []
  const place = ladder.findIndex((each) => each.id === step)
  const next = place < 0 ? undefined : ladder[place + 1]
  if (next) return { step: next }
  return exercise.noAddedWeight ? undefined : { addedWeight: incrementOf(exercise) }
}

function easier(exercise: Exercise, { step, addedWeight = 0 }: DoneOn): ProgressHint['to'] {
  if (addedWeight > 0) {
    return { addedWeight: kg(Math.max(0, addedWeight - incrementOf(exercise))) }
  }
  const ladder = exercise.ladder ?? []
  const before = ladder[ladder.findIndex((each) => each.id === step) - 1]
  return before && { step: before }
}

/**
 * The hint for the next Sets of an Exercise with a range, done on the step and Added weight of `on`.
 * It looks at the last 2 Sessions before `now` with the Exercise and range, which both have to be on
 * that step and weight: so there is none for a Session that starts on others than last time.
 */
export function progressHint({
  sessions,
  exercise,
  range,
  on,
  now,
  deload = false,
  choice = 'nearTop',
  enabled = true,
}: {
  sessions: Session[]
  exercise: Exercise
  /** The reps or seconds that are planned. */
  range: Range
  on: DoneOn
  /** The start of the Session it is for, or the current date for the next one. */
  now: number
  /** Whether that Session is of a Deload week. */
  deload?: boolean | undefined
  /** The choice of the Prescription. */
  choice?: Prescription['progressHint']
  /** The switch for all hints. */
  enabled?: boolean
}): ProgressHint | undefined {
  if (!enabled || choice === 'off' || deload) return undefined
  const two = earlierSessions(sessions, exercise.id, range, now).slice(0, 2).reverse()
  if (two.length < 2) return undefined
  const values = two.map(({ session, exercises }) =>
    exercises
      .filter((each) => each.step === on.step && (each.addedWeight ?? 0) === (on.addedWeight ?? 0))
      .map((each) => plannedValues(session, each)),
  )
  if (values.some((uses) => uses.length === 0)) return undefined
  const done = values.map((uses) => uses.flat().filter((value) => value !== undefined))

  if (values.every((uses) => uses.every((each) => reached(each, range, choice)))) {
    if (hadBreak(sessions, exercise.id, two[1]!.session.startedAt, now)) return undefined
    const to = harder(exercise, on)
    return { direction: 'up', done, ...(to && { to }) }
  }
  const isBelow = (value: number | undefined) => value !== undefined && value < range.min
  if (!values.every((uses) => uses.some((each) => each.some(isBelow)))) return undefined
  const to = easier(exercise, on)
  return to && { direction: 'easier', done, to }
}
