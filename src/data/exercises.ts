import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db.ts'
import { plannedStepIds } from './ladder.ts'
import { isLive } from './live.ts'
import { move } from './move.ts'
import { addRecord, changeRecord, updateRecord, type StoredRecord } from './records.ts'
import { isKept } from './sessions.ts'

export type MeasureType = 'reps' | 'seconds'

/** One rung of a Progression ladder. Records refer to it by `id`, so it can be renamed and moved. */
export interface ProgressionStep {
  id: string
  name: string
}

export interface Exercise extends StoredRecord {
  name: string
  measureType: MeasureType
  /** The Progression steps, easiest first. Left out without any. */
  ladder?: ProgressionStep[]
  /** It does not use Added weight, in any Routine. Left out means that it does. */
  noAddedWeight?: boolean
  /** In kg, how much the Progress hint goes up or down by. Above 0; left out means 2.5. */
  weightIncrement?: number
  /** Which stretch of the app it is, also after a rename. Left out for the athlete's own. */
  stretch?: string
  /** Archived: out of the choice lists, but kept. */
  archived?: boolean
}

/** The Exercises that are not deleted, by name. `undefined` while loading. */
export function useExercises(): Exercise[] | undefined {
  return useLiveQuery(async () => {
    const all = await db.exercises.toArray()
    return all.filter(isLive).sort((a, b) => a.name.localeCompare(b.name))
  })
}

export function createExercise(fields: {
  name: string
  measureType: MeasureType
}): Promise<Exercise> {
  return addRecord(db.exercises, fields)
}

export function renameExercise(id: string, name: string): Promise<void> {
  return updateRecord(db.exercises, id, { name })
}

export function setUsesAddedWeight(id: string, uses: boolean): Promise<void> {
  return updateRecord(db.exercises, id, { noAddedWeight: !uses })
}

/** By how much the Progress hint changes its weight, in kg. Above 0. */
export function setWeightIncrement(id: string, weightIncrement: number): Promise<void> {
  return updateRecord(db.exercises, id, { weightIncrement })
}

/**
 * The ids of the Progression steps of this Exercise that a Routine or Session holds. `undefined`
 * while loading.
 */
export function useUsedSteps(exerciseId: string): Set<string> | undefined {
  return useLiveQuery(async () => {
    const routines = (await db.routines.toArray()).filter(isLive)
    // A Session that no screen shows must not hold on to a step.
    const sessions = (await db.sessions.toArray()).filter(
      (session) => isLive(session) && isKept(session),
    )
    const planned = plannedStepIds(
      [...routines, ...sessions].flatMap((record) => record.prescriptions),
      exerciseId,
    )
    const done = sessions
      .flatMap((session) => session.exercises)
      .flatMap((each) => (each.exerciseId === exerciseId && each.step ? [each.step] : []))
    return new Set([...planned, ...done])
  }, [exerciseId])
}

function changeLadder(id: string, change: (ladder: ProgressionStep[]) => ProgressionStep[]) {
  return changeRecord(db.exercises, id, ({ ladder = [] }) => ({ ladder: change(ladder) }))
}

/** Adds it as the hardest step. */
export function addStep(exerciseId: string, name: string): Promise<void> {
  return changeLadder(exerciseId, (ladder) => [...ladder, { id: crypto.randomUUID(), name }])
}

export function renameStep(exerciseId: string, stepId: string, name: string): Promise<void> {
  return changeLadder(exerciseId, (ladder) =>
    ladder.map((step) => (step.id === stepId ? { ...step, name } : step)),
  )
}

/** Only for a step that `useUsedSteps` does not hold: records would lose what they refer to. */
export function removeStep(exerciseId: string, stepId: string): Promise<void> {
  return changeLadder(exerciseId, (ladder) => ladder.filter((step) => step.id !== stepId))
}

/** Puts the moved steps, in their own order, just before or after the target. */
export function moveSteps(
  exerciseId: string,
  moved: Set<string>,
  targetId: string,
  position: 'before' | 'after',
): Promise<void> {
  return changeLadder(exerciseId, (ladder) => move(ladder, moved, targetId, position))
}
