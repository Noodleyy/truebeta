import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db.ts'
import { addRecord, updateRecord, type StoredRecord } from './records.ts'

export type MeasureType = 'reps' | 'seconds'

export interface Exercise extends StoredRecord {
  name: string
  measureType: MeasureType
}

/** The Exercises that are not deleted, by name. `undefined` while loading. */
export function useExercises(): Exercise[] | undefined {
  return useLiveQuery(async () => {
    const all = await db.exercises.toArray()
    return all
      .filter((exercise) => exercise.deletedAt === null)
      .sort((a, b) => a.name.localeCompare(b.name))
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
