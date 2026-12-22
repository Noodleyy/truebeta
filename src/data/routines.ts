import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db.ts'
import { addRecord, updateRecord, type StoredRecord } from './records.ts'

/** A single number is a range whose ends are equal. */
export interface Range {
  min: number
  max: number
}

export interface Prescription {
  id: string
  exerciseId: string
  sets: Range
  /** Reps or seconds, as the Exercise's Measure type says. */
  amount: Range
}

export interface Routine extends StoredRecord {
  name: string
  prescriptions: Prescription[]
}

type RoutineFields = Pick<Routine, 'name' | 'prescriptions'>

/** The Routines that are not deleted, oldest first. `undefined` while loading. */
export function useRoutines(): Routine[] | undefined {
  return useLiveQuery(async () => {
    const all = await db.routines.toArray()
    return all
      .filter((routine) => routine.deletedAt === null)
      .sort((a, b) => a.createdAt - b.createdAt)
  })
}

/** `undefined` while loading, `null` when there is no such Routine. */
export function useRoutine(id: string): Routine | null | undefined {
  return useLiveQuery(async () => {
    const routine = await db.routines.get(id)
    return routine && routine.deletedAt === null ? routine : null
  }, [id])
}

export function createRoutine(fields: RoutineFields): Promise<Routine> {
  return addRecord(db.routines, fields)
}

export function updateRoutine(id: string, fields: RoutineFields): Promise<void> {
  return updateRecord(db.routines, id, fields)
}
