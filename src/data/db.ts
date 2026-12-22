import { Dexie, type EntityTable } from 'dexie'
import type { Exercise } from './exercises.ts'
import type { Routine } from './routines.ts'

// Only src/data/ may import this: screens use the functions and hooks next to it (ADR 0003).
export const db = new Dexie('training-tracker') as Dexie & {
  exercises: EntityTable<Exercise, 'id'>
  routines: EntityTable<Routine, 'id'>
}

db.version(1).stores({ exercises: 'id', routines: 'id' })
