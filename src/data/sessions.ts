import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db.ts'
import type { MeasureType } from './exercises.ts'
import { stepEnds } from './ladder.ts'
import { isLive } from './live.ts'
import { addRecord, changeRecord, deleteRecordIf, type StoredRecord } from './records.ts'
import type { Prescription, Routine } from './routines.ts'

/** One continuous effort, saying itself what its value counts. */
export interface LoggedSet {
  measureType: MeasureType
  value: number
}

export interface SessionExercise {
  id: string
  exerciseId: string
  /** Of the Session's own Prescriptions. */
  prescriptionId: string
  /** The places for Sets, in order. `null` is an empty one: nothing of it was done. */
  sets: (LoggedSet | null)[]
  /** In kg, for all its Sets. Left out without any. */
  addedWeight?: number
  /** The id of the Progression step, for all its Sets. */
  step?: string
}

export interface Session extends StoredRecord {
  startedAt: number
  note: string
  /** For display only: no Prescription is read through it (ADR 0004). */
  routineId: string | null
  prescriptions: Prescription[]
  exercises: SessionExercise[]
}

/** A Session is worth keeping once it holds a logged Set or a note (docs/screens.md). */
export const isKept = (session: Session) =>
  session.note.trim() !== '' ||
  session.exercises.some((exercise) => exercise.sets.some((set) => set !== null))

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
  const done = (each: SessionExercise) => each.sets.some((set) => set !== null)

  return new Map(
    current.exercises.flatMap(({ id, exerciseId }) => {
      const same = (each: SessionExercise) => each.exerciseId === exerciseId
      const turn = current.exercises.filter(same).findIndex((each) => each.id === id)
      const previous = earlier
        .map((session) => session.exercises.filter(same))
        .find((each) => each.some(done))
      const paired = previous?.[turn]
      const last = paired && done(paired) ? paired : previous?.findLast(done)
      return last ? [[id, last] as const] : []
    }),
  )
}

/** The Sets of last time, per Session exercise. Empty when there is none. */
export async function lastSets(
  current: Pick<Session, 'startedAt' | 'exercises'>,
): Promise<Map<string, SessionExercise['sets']>> {
  const last = await lastSessionExercises(current)
  return new Map(current.exercises.map(({ id }) => [id, last.get(id)?.sets ?? []]))
}

/** `undefined` while loading. A Session exercise that is not in it yet is still loading too. */
export function useLastSets(session: Session) {
  // Not the Sets: logging one does not change what was done before.
  const exercises = session.exercises.map((each) => `${each.id}:${each.exerciseId}`).join()
  return useLiveQuery(() => lastSets(session), [session.id, session.startedAt, exercises])
}

/**
 * Starts from a copy of the Routine's Prescriptions (ADR 0004). Added weight and Progression step
 * start from last time, otherwise from the low end of the Prescription; a step that neither gives
 * is the first of the ladder.
 */
export async function startSession(routine: Routine): Promise<Session> {
  const startedAt = Date.now()
  const prescriptions = structuredClone(routine.prescriptions)
  const exercises: SessionExercise[] = prescriptions.map((prescription) => ({
    id: crypto.randomUUID(),
    exerciseId: prescription.exerciseId,
    prescriptionId: prescription.id,
    sets: Array.from({ length: prescription.sets.min }, () => null),
  }))
  const last = await lastSessionExercises({ startedAt, exercises })
  const known = await db.exercises.bulkGet(exercises.map((each) => each.exerciseId))
  for (const [index, each] of exercises.entries()) {
    // Going without last time counts too: the Prescription is only for a first time.
    const previous = last.get(each.id)
    const addedWeight = previous ? previous.addedWeight : prescriptions[index]!.addedWeight?.min
    if (addedWeight) each.addedWeight = addedWeight
    const ladder = known[index]?.ladder ?? []
    const step =
      ladder.find((each) => each.id === previous?.step) ??
      stepEnds(ladder, prescriptions[index]!.step)[0] ??
      ladder[0]
    if (step) each.step = step.id
  }
  return addRecord(db.sessions, {
    startedAt,
    note: '',
    routineId: routine.id,
    prescriptions,
    exercises,
  })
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
    const changed = { ...exercise, sets: exercise.sets.with(index, set) }
    if (step !== undefined) changed.step ??= step
    return changed
  })
}

export function addEmptySet(sessionId: string, sessionExerciseId: string): Promise<void> {
  return changeSessionExercise(sessionId, sessionExerciseId, (exercise) => ({
    ...exercise,
    sets: [...exercise.sets, null],
  }))
}

/** Without a weight it is taken off. */
export function setAddedWeight(
  sessionId: string,
  sessionExerciseId: string,
  addedWeight: number | undefined,
): Promise<void> {
  return changeSessionExercise(sessionId, sessionExerciseId, (exercise) => {
    const changed = { ...exercise }
    delete changed.addedWeight
    if (addedWeight !== undefined) changed.addedWeight = addedWeight
    return changed
  })
}

export function setStep(sessionId: string, sessionExerciseId: string, step: string): Promise<void> {
  return changeRecord(db.sessions, sessionId, ({ exercises }) => ({
    exercises: exercises.map((each) => (each.id === sessionExerciseId ? { ...each, step } : each)),
  }))
}

export function setSessionNote(id: string, note: string): Promise<void> {
  return changeRecord(db.sessions, id, () => ({ note }))
}

export function discardIfEmpty(id: string): Promise<void> {
  return deleteRecordIf(db.sessions, id, (session) => !isKept(session))
}
