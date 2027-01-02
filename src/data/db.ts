import { Dexie, type EntityTable } from 'dexie'
import type { Exercise } from './exercises.ts'
import { isLive } from './live.ts'
import type { PancakeMeasurement, Photo } from './measurements.ts'
import type { Cycle, Plan } from './plans.ts'
import { defaultRoutineIcon, leastUsedColour } from './routineLook.ts'
import type { Routine } from './routines.ts'
import type { Session } from './sessions.ts'

// Only src/data/ may import this: screens use the functions and hooks next to it (ADR 0003).
export const db = new Dexie('truebeta') as Dexie & {
  exercises: EntityTable<Exercise, 'id'>
  routines: EntityTable<Routine, 'id'>
  sessions: EntityTable<Session, 'id'>
  plans: EntityTable<Plan, 'id'>
  cycles: EntityTable<Cycle, 'id'>
  measurements: EntityTable<PancakeMeasurement, 'id'>
  photos: EntityTable<Photo, 'id'>
}

db.version(1).stores({ exercises: 'id', routines: 'id' })
db.version(2).stores({ sessions: 'id' })
// Routines got an icon and a Routine colour. The older ones are given theirs once, in the order
// they were made, and `updatedAt` stays: the athlete changed nothing.
db.version(3)
  .stores({})
  .upgrade(async (transaction) => {
    const table = transaction.table<Routine, string>('routines')
    const routines = (await table.toArray()).sort((a, b) => a.createdAt - b.createdAt)
    const inUse: Routine[] = []
    for (const routine of routines) {
      routine.icon = defaultRoutineIcon
      routine.colour = leastUsedColour(inUse)
      if (isLive(routine)) inUse.push(routine)
    }
    await table.bulkPut(routines)
  })
// Plans and Cycles. Everything new in the other records may be left out, so they stay as they are.
db.version(4).stores({ plans: 'id', cycles: 'id' })
// Pancake measurements and photos. The two indexes of the photos let a look at their dates or at the
// tombstones leave the pictures unread. Everything new in the other records may be left out.
db.version(5).stores({ measurements: 'id', photos: 'id, updatedAt, deletedAt' })
