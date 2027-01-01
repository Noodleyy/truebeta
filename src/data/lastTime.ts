// What a Session starts with, and what it is compared with: the last time with the same Exercise and
// range, a step or weight just chosen, and the suggested number. Pure functions over the records.
import type { Exercise, MeasureType } from './exercises.ts'
import { stepEnds } from './ladder.ts'
import { isLive } from './live.ts'
import type { Prescription, Range, Routine } from './routines.ts'
import type { Session, SessionExercise } from './sessions.ts'

/** Whether something of it was logged. */
export const isDone = ({ sets }: SessionExercise) => sets.some((set) => set !== null)

const sameRange = (a: Range | undefined, b: Range | undefined) =>
  a?.min === b?.min && a?.max === b?.max

/** The reps or seconds that were planned for it. `undefined` without a Prescription. */
export function rangeOf(
  session: Pick<Session, 'prescriptions'>,
  { prescriptionId }: SessionExercise,
): Range | undefined {
  return session.prescriptions.find((each) => each.id === prescriptionId)?.amount
}

/** An Exercise done with a range. Without a range, with any. */
const isOf = (
  session: Pick<Session, 'prescriptions'>,
  exercise: SessionExercise,
  exerciseId: string,
  range: Range | undefined,
) => exercise.exerciseId === exerciseId && (!range || sameRange(rangeOf(session, exercise), range))

/** One Session, with those of its Session exercises that were asked for. */
interface Found {
  session: Session
  exercises: SessionExercise[]
}

/** The Sessions that started before `before` and did something of these, the latest first. */
function sessionsWith(
  sessions: Session[],
  asked: (session: Session, exercise: SessionExercise) => boolean,
  before: number,
): Found[] {
  return sessions
    .filter((session) => isLive(session) && session.startedAt < before)
    .sort((a, b) => b.startedAt - a.startedAt)
    .map((session) => ({
      session,
      exercises: session.exercises.filter((each) => asked(session, each)),
    }))
    .filter(({ exercises }) => exercises.some(isDone))
}

/** Without the Sessions of a Deload week, unless there is nothing else. */
function withoutDeload(all: Found[]): SessionExercise[][] {
  const usual = all.filter(({ session }) => !session.deload)
  return (usual.length > 0 ? usual : all).map(({ exercises }) => exercises)
}

/**
 * The Sessions in which something was logged of this Exercise with this range, the latest first,
 * without those of a Deload week.
 */
export function earlierSessions(
  sessions: Session[],
  exerciseId: string,
  range: Range,
  before = Infinity,
): Found[] {
  const asked = (session: Session, each: SessionExercise) => isOf(session, each, exerciseId, range)
  return sessionsWith(sessions, asked, before).filter(({ session }) => !session.deload)
}

/**
 * The step of the last time this Exercise was done with this range, otherwise with any. Without the
 * Sessions of a Deload week, unless there is nothing else.
 */
export function lastStepOf(
  sessions: Session[],
  exerciseId: string,
  range: Range,
): string | undefined {
  const withRange = (asked: Range | undefined) => {
    const [latest] = withoutDeload(
      sessionsWith(sessions, (session, each) => isOf(session, each, exerciseId, asked), Infinity),
    )
    return latest?.findLast(isDone)?.step
  }
  return withRange(range) ?? withRange(undefined)
}

/** The one at the same turn if it was done, otherwise the last one that was. */
function paired(
  exercises: SessionExercise[],
  turn: number,
  fits: (exercise: SessionExercise) => boolean = () => true,
): SessionExercise | undefined {
  const fitting = (each: SessionExercise) => isDone(each) && fits(each)
  const same = exercises[turn]
  return same && fitting(same) ? same : exercises.findLast(fitting)
}

/** What was done before of one Session exercise. */
export interface LastTime {
  /** Last time itself. Left out without one. */
  last?: SessionExercise
  /** Per earlier Session with the range, the latest first: its Session exercises of it. */
  sessions: SessionExercise[][]
  /** Which one it is, of those that come more than once with the range. */
  turn: number
}

type Current = Pick<Session, 'startedAt' | 'exercises' | 'prescriptions'>

/**
 * Last time, per Session exercise: of the same Exercise with the same range, from any Routine. One
 * without a range looks at any range.
 */
export function lastTimesOf(sessions: Session[], current: Current): Map<string, LastTime> {
  return new Map(
    current.exercises.map((exercise) => {
      const { id, exerciseId } = exercise
      const range = rangeOf(current, exercise)
      const asked = (session: Pick<Session, 'prescriptions'>, each: SessionExercise) =>
        isOf(session, each, exerciseId, range)
      const turn = current.exercises
        .filter((each) => asked(current, each))
        .findIndex((each) => each.id === id)
      const earlier = withoutDeload(sessionsWith(sessions, asked, current.startedAt))
      const last = earlier[0] && paired(earlier[0], turn)
      return [id, { ...(last && { last }), sessions: earlier, turn }]
    }),
  )
}

/** What the next Set is done on. */
export interface DoneOn {
  step?: string | undefined
  addedWeight?: number | undefined
}

/**
 * What the large number starts from: the latest Session with the same range on the same step and
 * with the same Added weight, for the same Set, otherwise its final Set. Without one it is the low
 * end of the range, and always in the Deload week. An Exercise without a range then stays at last
 * time's number, and has no number without one. `hint` is last time's value for this very Set.
 */
export function suggest(
  { last, sessions, turn }: LastTime,
  on: DoneOn,
  {
    index,
    measureType,
    amount,
    deload,
  }: {
    index: number
    measureType: MeasureType
    amount?: Range | undefined
    deload?: boolean | undefined
  },
): { value?: number; hint?: number } {
  const valueOf = (set: SessionExercise['sets'][number] | undefined) =>
    set?.measureType === measureType ? set.value : undefined
  const numberOf = (exercise: SessionExercise | undefined) =>
    exercise &&
    (valueOf(exercise.sets[index]) ?? valueOf(exercise.sets.findLast((set) => set !== null)))
  const sameAs = (each: SessionExercise) =>
    each.step === on.step && each.addedWeight === on.addedWeight
  const matching = sessions.map((each) => paired(each, turn, sameAs)).find((each) => each)

  const value =
    deload && amount ? amount.min : (numberOf(matching) ?? (amount ? amount.min : numberOf(last)))
  const hint = valueOf(last?.sets[index])
  return { ...(value !== undefined && { value }), ...(hint !== undefined && { hint }) }
}

/**
 * Whether the Exercise was done, after `chosenAt`, with the range of the Prescription that holds the
 * choice, or as that Prescription before its range was changed. A Deload week does not count.
 */
function isUsedUp(sessions: Session[], prescription: Prescription, chosenAt: number) {
  return sessions.some(
    (session) =>
      isLive(session) &&
      !session.deload &&
      session.createdAt >= chosenAt &&
      session.exercises.some(
        (each) =>
          isDone(each) &&
          each.exerciseId === prescription.exerciseId &&
          (each.prescriptionId === prescription.id ||
            sameRange(rangeOf(session, each), prescription.amount)),
      ),
  )
}

/**
 * The Prescriptions of any Routine whose step, or weight, the athlete chose for this Exercise and
 * range and that still waits to be used, the latest choice first.
 */
function choices(
  sessions: Session[],
  routines: Routine[],
  { exerciseId, amount }: Prescription,
  field: 'stepChosenAt' | 'addedWeightChosenAt',
): Prescription[] {
  return routines
    .filter(isLive)
    .flatMap((routine) => routine.prescriptions)
    .filter(
      (each) =>
        each.exerciseId === exerciseId &&
        sameRange(each.amount, amount) &&
        each[field] !== undefined &&
        !isUsedUp(sessions, each, each[field]),
    )
    .sort((a, b) => b[field]! - a[field]!)
}

/**
 * The step and Added weight a new Session exercise starts on. A choice of the athlete goes first,
 * then last time with this range. Without one: the last time as the same Prescription, what that
 * plans, the last time with another range, and the first step without Added weight. An Exercise
 * that does not use Added weight starts without it.
 */
export function startingOn(
  fresh: SessionExercise,
  {
    last: { last, turn },
    exercise,
    planned,
    sessions,
    startedAt,
  }: {
    last: LastTime
    exercise: Exercise | undefined
    /**
     * Its Prescription as the Routine has it, and every Routine, for what the athlete chose. Left
     * out for an Exercise added during the Session.
     */
    planned?: { prescription: Prescription; routines: Routine[] } | undefined
    sessions: Session[]
    startedAt: number
  },
): SessionExercise {
  const ladder = exercise?.ladder ?? []
  const prescription = planned?.prescription
  const onLadder = (id: string | undefined) => ladder.find((step) => step.id === id)?.id
  const stepOf = (of: Prescription | undefined) => stepEnds(ladder, of?.step)[0]?.id

  const latestOf = (asked: (each: SessionExercise) => boolean) => {
    const [latest] = withoutDeload(sessionsWith(sessions, (_, each) => asked(each), startedAt))
    return latest && paired(latest, turn)
  }
  // Only looked at without a last time with this range.
  const samePlace =
    !last && prescription
      ? latestOf(
          (each) => each.exerciseId === fresh.exerciseId && each.prescriptionId === prescription.id,
        )
      : undefined
  const anyRange =
    !last && prescription ? latestOf((each) => each.exerciseId === fresh.exerciseId) : undefined

  const chosenStep = planned
    ? choices(sessions, planned.routines, planned.prescription, 'stepChosenAt')
        .map(stepOf)
        .find((id) => id)
    : undefined
  const step =
    chosenStep ??
    onLadder(last?.step) ??
    onLadder(samePlace?.step) ??
    stepOf(prescription) ??
    onLadder(anyRange?.step) ??
    ladder[0]?.id

  const [chosenWeight] = planned
    ? choices(sessions, planned.routines, planned.prescription, 'addedWeightChosenAt')
    : []
  const before = last ?? samePlace
  // Going without counts too, chosen or done.
  const addedWeight = chosenWeight
    ? chosenWeight.addedWeight?.min
    : before
      ? before.addedWeight
      : (prescription?.addedWeight?.min ?? anyRange?.addedWeight)

  return {
    ...fresh,
    ...(step !== undefined && { step }),
    ...(!!addedWeight && !exercise?.noAddedWeight && { addedWeight }),
  }
}
