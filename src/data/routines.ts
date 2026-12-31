import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db.ts'
import { isLive } from './live.ts'
import { stepSetsOfWeek } from './plans.ts'
import { addRecord, changeRecord, updateRecord, type StoredRecord } from './records.ts'
import type { RoutineColour, RoutineIcon } from './routineLook.ts'

/** A single number is a range whose ends are equal. */
export interface Range {
  min: number
  max: number
}

/** Two Progression step ids, equal for a single step. Their order is the ladder's, not this one's. */
export interface StepRange {
  from: string
  to: string
}

export interface Prescription {
  id: string
  exerciseId: string
  sets: Range
  /** Reps or seconds, as the Exercise's Measure type says. */
  amount: Range
  /** In kg. */
  addedWeight?: Range
  /** Planned only, in seconds. */
  rest?: Range
  /** Planned only: four digits. */
  tempo?: string
  step?: StepRange
  /**
   * The Sets of weeks 2 and later, the first of these being week 2. `sets` is week 1. Read them with
   * `setsOfWeek`, which knows what a week means that is left out: `null`, or past the end.
   */
  laterSets?: (Range | null)[]
  /** The category of the Built-in plan that the Exercise was chosen for. */
  category?: string
  /** How strict the Progress hint is, or off. Left out means near the top. */
  progressHint?: 'nearTop' | 'everySet' | 'off'
  /** When the athlete last chose the planned step. */
  stepChosenAt?: number
  /** When the athlete last chose the planned Added weight. */
  addedWeightChosenAt?: number
}

export interface Routine extends StoredRecord {
  name: string
  icon: RoutineIcon
  colour: RoutineColour
  prescriptions: Prescription[]
  /** Archived: out of the choice lists, but kept. */
  archived?: boolean
}

export type RoutineFields = Pick<Routine, 'name' | 'icon' | 'colour' | 'prescriptions'>

/** The Routines that are not deleted, oldest first. `undefined` while loading. */
export function useRoutines(): Routine[] | undefined {
  return useLiveQuery(async () => {
    const all = await db.routines.toArray()
    return all.filter(isLive).sort((a, b) => a.createdAt - b.createdAt)
  })
}

/** `undefined` while loading, `null` when there is no such Routine. */
export function useRoutine(id: string): Routine | null | undefined {
  return useLiveQuery(async () => {
    const routine = await db.routines.get(id)
    return routine && isLive(routine) ? routine : null
  }, [id])
}

/** Every Routine there ever was, for the Sessions that were started from it. */
export function useRoutinesById(): Map<string, Routine> | undefined {
  return useLiveQuery(async () => {
    const all = await db.routines.toArray()
    return new Map(all.map((routine) => [routine.id, routine]))
  })
}

export function createRoutine(fields: RoutineFields): Promise<Routine> {
  return addRecord(db.routines, fields)
}

export function updateRoutine(id: string, fields: RoutineFields): Promise<void> {
  return updateRecord(db.routines, id, fields)
}

/** One more or one less Set in one week, stored at once. See `stepSetsOfWeek`. */
export function changeSetsOfWeek(
  routineId: string,
  prescriptionId: string,
  week: number,
  weeks: number,
  by: 1 | -1,
): Promise<void> {
  return changeRecord(db.routines, routineId, ({ prescriptions }) => ({
    prescriptions: prescriptions.map((each) =>
      each.id === prescriptionId ? stepSetsOfWeek(each, week, weeks, by) : each,
    ),
  }))
}
