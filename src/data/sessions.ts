import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db.ts'
import type { Exercise, MeasureType } from './exercises.ts'
import { stepEnds } from './ladder.ts'
import { isLive } from './live.ts'
import { setsOfWeek } from './plans.ts'
import { addRecord, changeRecord, deleteRecordIf, type StoredRecord } from './records.ts'
import type { Prescription, Range, Routine } from './routines.ts'

/** One continuous effort, saying itself what its value counts. */
export interface LoggedSet {
  measureType: MeasureType
  value: number
}

export interface SessionExercise {
  id: string
  exerciseId: string
  /** Of the Session's own Prescriptions. Left out for an Exercise the Session did not begin with. */
  prescriptionId?: string
  /** The places for Sets, in order. `null` is an empty one: nothing of it was done. */
  sets: (LoggedSet | null)[]
  /** In kg, for all its Sets. Left out without any. */
  addedWeight?: number
  /** The id of the Progression step, for all its Sets. */
  step?: string
  /** How hard it felt, a whole number from 1 to 10. Left out without one. */
  rpe?: number
  /** Left out without one. */
  note?: string
}

/**
 * A Session's own copy of a Prescription, with the Sets of its week. What only the Routine needs is
 * not in it (ADR 0004).
 */
type SessionPrescription = Omit<Prescription, (typeof routineOnly)[number]>

const routineOnly = [
  'laterSets',
  'category',
  'progressHint',
  'stepChosenAt',
  'addedWeightChosenAt',
] as const satisfies (keyof Prescription)[]

export interface Session extends StoredRecord {
  startedAt: number
  note: string
  /** For display only: no Prescription is read through it (ADR 0004). */
  routineId: string | null
  prescriptions: SessionPrescription[]
  exercises: SessionExercise[]
  /** The Plan of its Routine. Left out without one. */
  planId?: string
  /** The running Cycle of the Plan. Without one, this and the three below are left out. */
  cycleId?: string
  week?: number
  /** Whether that week was the Deload week. */
  deload?: boolean
  /** The id of the choice of a week it was started under. */
  weekChoiceId?: string
}

/** The reps or seconds that were planned for it. `undefined` without a Prescription. */
export function rangeOf(
  session: Pick<Session, 'prescriptions'>,
  { prescriptionId }: SessionExercise,
): Range | undefined {
  return session.prescriptions.find((each) => each.id === prescriptionId)?.amount
}

/** Its Sets without the empty places. */
export const loggedSets = ({ sets }: SessionExercise) => sets.filter((set) => set !== null)

export const isDone = (exercise: SessionExercise) => loggedSets(exercise).length > 0

/** Whether it holds something the athlete put in: a logged Set or a note. */
export const isFilled = (exercise: SessionExercise) => isDone(exercise) || !!exercise.note?.trim()

/** A Session is worth keeping once it holds a logged Set or a note (docs/screens.md). */
export const isKept = (session: Session) =>
  session.note.trim() !== '' || session.exercises.some(isFilled)

/** The Sessions to show, the latest start first. `undefined` while loading. */
export function useSessions(): Session[] | undefined {
  return useLiveQuery(async () => {
    const all = await db.sessions.toArray()
    return all
      .filter((session) => isLive(session) && isKept(session))
      .sort((a, b) => b.startedAt - a.startedAt)
  })
}

/** `undefined` while loading, `null` when there is no such Session. */
export function useSession(id: string): Session | null | undefined {
  return useLiveQuery(async () => {
    const session = await db.sessions.get(id)
    return session && isLive(session) ? session : null
  }, [id])
}

/**
 * Last time, per Session exercise: from the Session that started latest before this one and did
 * something of that Exercise. An Exercise that comes twice is paired by its turn. Without a last
 * time there is no entry.
 */
async function lastSessionExercises(
  current: Pick<Session, 'startedAt' | 'exercises'>,
): Promise<Map<string, SessionExercise>> {
  const all = await db.sessions.toArray()
  const earlier = all
    .filter((session) => isLive(session) && session.startedAt < current.startedAt)
    .sort((a, b) => b.startedAt - a.startedAt)

  return new Map(
    current.exercises.flatMap(({ id, exerciseId }) => {
      const same = (each: SessionExercise) => each.exerciseId === exerciseId
      const turn = current.exercises.filter(same).findIndex((each) => each.id === id)
      const previous = earlier
        .map((session) => session.exercises.filter(same))
        .find((each) => each.some(isDone))
      const paired = previous?.[turn]
      const last = paired && isDone(paired) ? paired : previous?.findLast(isDone)
      return last ? [[id, last] as const] : []
    }),
  )
}

/** What last time holds that the log screen shows. */
export type LastTime = Pick<SessionExercise, 'sets' | 'rpe'>

/** Last time, per Session exercise. Without one, its Sets are empty. */
export async function lastTimes(
  current: Pick<Session, 'startedAt' | 'exercises'>,
): Promise<Map<string, LastTime>> {
  const last = await lastSessionExercises(current)
  return new Map(current.exercises.map(({ id }) => [id, last.get(id) ?? { sets: [] }]))
}

/** `undefined` while loading. A Session exercise that is not in it yet is still loading too. */
export function useLastTimes(session: Session) {
  // Not the Sets: logging one does not change what was done before.
  const exercises = session.exercises.map((each) => `${each.id}:${each.exerciseId}`).join()
  return useLiveQuery(() => lastTimes(session), [session.id, session.startedAt, exercises])
}

/**
 * Added weight and Progression step start from last time, otherwise from the low end of the
 * Prescription; a step that neither gives is the first of the ladder. An Exercise that does not use
 * Added weight starts without it.
 */
function prefill(
  fresh: SessionExercise,
  previous: SessionExercise | undefined,
  exercise: Exercise | undefined,
  prescription?: SessionPrescription,
): SessionExercise {
  const filled = { ...fresh }
  const ladder = exercise?.ladder ?? []
  // Going without last time counts too: the Prescription is only for a first time.
  const addedWeight = previous ? previous.addedWeight : prescription?.addedWeight?.min
  if (addedWeight && !exercise?.noAddedWeight) filled.addedWeight = addedWeight
  const step =
    ladder.find((each) => each.id === previous?.step) ??
    stepEnds(ladder, prescription?.step)[0] ??
    ladder[0]
  if (step) filled.step = step.id
  return filled
}

/** The Plan of a Routine and, while it has a running Cycle, the week that a Session belongs to. */
export interface PlannedSession {
  planId: string
  cycle?: { cycleId: string; week: number; deload: boolean; weekChoiceId: string }
}

/** With the Sets of the week, or those of week 1 without one. */
function copyPrescription(
  prescription: Prescription,
  cycle: PlannedSession['cycle'],
): SessionPrescription {
  const copy = structuredClone(prescription)
  if (cycle) copy.sets = { ...setsOfWeek(prescription, cycle.week, cycle.deload) }
  for (const field of routineOnly) delete copy[field]
  return copy
}

/** Starts from a copy of the Routine's Prescriptions (ADR 0004). */
export async function startSession(routine: Routine, planned?: PlannedSession): Promise<Session> {
  const startedAt = Date.now()
  const prescriptions = routine.prescriptions.map((each) => copyPrescription(each, planned?.cycle))
  const exercises: SessionExercise[] = prescriptions.map((prescription) => ({
    id: crypto.randomUUID(),
    exerciseId: prescription.exerciseId,
    prescriptionId: prescription.id,
    sets: Array.from({ length: prescription.sets.min }, () => null),
  }))
  const last = await lastSessionExercises({ startedAt, exercises })
  const known = await db.exercises.bulkGet(exercises.map((each) => each.exerciseId))
  return addRecord(db.sessions, {
    startedAt,
    note: '',
    routineId: routine.id,
    prescriptions,
    exercises: exercises.map((each, index) =>
      prefill(each, last.get(each.id), known[index], prescriptions[index]),
    ),
    ...(planned && { planId: planned.planId, ...planned.cycle }),
  })
}

/** Without a Routine, and without Exercises yet. */
export function startEmptySession(): Promise<Session> {
  return addRecord(db.sessions, {
    startedAt: Date.now(),
    note: '',
    routineId: null,
    prescriptions: [],
    exercises: [],
  })
}

/**
 * Puts an Exercise that has no Prescription in the Session, with one empty Set. `place` says where
 * among the others.
 */
async function placeExercise(
  sessionId: string,
  exerciseId: string,
  place: (exercises: SessionExercise[], added: SessionExercise) => SessionExercise[],
): Promise<string> {
  const fresh: SessionExercise = { id: crypto.randomUUID(), exerciseId, sets: [null] }
  const session = await db.sessions.get(sessionId)
  const last =
    session &&
    (await lastSessionExercises({
      startedAt: session.startedAt,
      exercises: place(session.exercises, fresh),
    }))
  const exercise = await db.exercises.get(exerciseId)
  const added = prefill(fresh, last?.get(fresh.id), exercise)
  await changeRecord(db.sessions, sessionId, ({ exercises }) => ({
    exercises: place(exercises, added),
  }))
  return added.id
}

/** Adds it as the last one. Gives the id of the new Session exercise. */
export function addSessionExercise(sessionId: string, exerciseId: string): Promise<string> {
  return placeExercise(sessionId, exerciseId, (exercises, added) => [...exercises, added])
}

/**
 * Puts another Exercise in its place. What was logged or noted for the old one was really done, so
 * that stays, without its empty Sets. Gives the id of the new Session exercise.
 */
export function swapSessionExercise(
  sessionId: string,
  sessionExerciseId: string,
  exerciseId: string,
): Promise<string> {
  return placeExercise(sessionId, exerciseId, (exercises, added) =>
    exercises.flatMap((each) => {
      if (each.id !== sessionExerciseId) return [each]
      const kept = { ...each, sets: loggedSets(each) }
      return isFilled(each) ? [kept, added] : [added]
    }),
  )
}

/** With everything logged for it. Its Prescription stays: it is what the Session began with. */
export function removeSessionExercise(sessionId: string, sessionExerciseId: string): Promise<void> {
  return changeRecord(db.sessions, sessionId, ({ exercises }) => ({
    exercises: exercises.filter((each) => each.id !== sessionExerciseId),
  }))
}

/** Undoes a removal: as it was, at the same place. */
export function restoreSessionExercise(
  sessionId: string,
  removed: SessionExercise,
  index: number,
): Promise<void> {
  return changeRecord(db.sessions, sessionId, ({ exercises }) => ({
    exercises: exercises.toSpliced(index, 0, removed),
  }))
}

function changeSessionExercise(
  sessionId: string,
  sessionExerciseId: string,
  change: (exercise: SessionExercise) => SessionExercise,
) {
  return changeRecord(db.sessions, sessionId, ({ exercises }) => ({
    exercises: exercises.map((each) => (each.id === sessionExerciseId ? change(each) : each)),
  }))
}

/**
 * Puts a Set in a place, also over one logged earlier. `step` is for a Session exercise that has
 * none yet: its ladder was made after the Session started.
 */
export function logSet(
  sessionId: string,
  sessionExerciseId: string,
  index: number,
  set: LoggedSet,
  step?: string,
): Promise<void> {
  return changeSessionExercise(sessionId, sessionExerciseId, (exercise) => {
    const sets = [...exercise.sets]
    // Not `with`: an Exercise that was swapped can have no place left.
    sets[index] = set
    const changed = { ...exercise, sets }
    if (step !== undefined) changed.step ??= step
    return changed
  })
}

/** Empties the place of a Set that was logged by mistake. The place itself stays. */
export function takeBackSet(
  sessionId: string,
  sessionExerciseId: string,
  index: number,
): Promise<void> {
  return changeSessionExercise(sessionId, sessionExerciseId, (exercise) => ({
    ...exercise,
    sets: exercise.sets.with(index, null),
  }))
}

export function addEmptySet(sessionId: string, sessionExerciseId: string): Promise<void> {
  return changeSessionExercise(sessionId, sessionExerciseId, (exercise) => ({
    ...exercise,
    sets: [...exercise.sets, null],
  }))
}

/** With an optional field set, or left out without a value. */
function withOptional<K extends 'addedWeight' | 'rpe' | 'note'>(
  exercise: SessionExercise,
  key: K,
  value: SessionExercise[K] | undefined,
): SessionExercise {
  const changed = { ...exercise }
  delete changed[key]
  if (value !== undefined) changed[key] = value
  return changed
}

/** Without a weight it is taken off. */
export function setAddedWeight(
  sessionId: string,
  sessionExerciseId: string,
  addedWeight: number | undefined,
): Promise<void> {
  return changeSessionExercise(sessionId, sessionExerciseId, (exercise) =>
    withOptional(exercise, 'addedWeight', addedWeight),
  )
}

export function setStep(sessionId: string, sessionExerciseId: string, step: string): Promise<void> {
  return changeRecord(db.sessions, sessionId, ({ exercises }) => ({
    exercises: exercises.map((each) => (each.id === sessionExerciseId ? { ...each, step } : each)),
  }))
}

/** Without an RPE it is cleared. */
export function setRpe(
  sessionId: string,
  sessionExerciseId: string,
  rpe: number | undefined,
): Promise<void> {
  return changeSessionExercise(sessionId, sessionExerciseId, (exercise) =>
    withOptional(exercise, 'rpe', rpe),
  )
}

/** An empty note is none. */
export function setExerciseNote(
  sessionId: string,
  sessionExerciseId: string,
  note: string,
): Promise<void> {
  return changeSessionExercise(sessionId, sessionExerciseId, (exercise) =>
    withOptional(exercise, 'note', note.trim() === '' ? undefined : note),
  )
}

export function setSessionNote(id: string, note: string): Promise<void> {
  return changeRecord(db.sessions, id, () => ({ note }))
}

export function setSessionStart(id: string, startedAt: number): Promise<void> {
  return changeRecord(db.sessions, id, () => ({ startedAt }))
}

/** Leaves a tombstone (ADR 0003). */
export function deleteSession(id: string): Promise<void> {
  return deleteRecordIf(db.sessions, id, () => true)
}

export function discardIfEmpty(id: string): Promise<void> {
  return deleteRecordIf(db.sessions, id, (session) => !isKept(session))
}
