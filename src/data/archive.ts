// Tidying up without losing history: what is used is Archived, what is not is deleted.
import type { EntityTable } from 'dexie'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db.ts'
import { isLive } from './live.ts'
import { deleteRecordIf, restoreRecord, updateRecord, type StoredRecord } from './records.ts'
import { isKept } from './sessions.ts'
import { write } from './storage.ts'

export type Kind = 'exercise' | 'routine'

/** What was taken out of the choice lists, and how. */
export interface PutAway {
  kind: Kind
  id: string
  name: string
  how: 'archived' | 'deleted'
}

/**
 * The ids that history or a plan refers to: an Exercise through a Routine or Session, a Routine
 * through a Session that was started from it.
 */
async function usedIds(): Promise<Record<Kind, Set<string>>> {
  const routines = (await db.routines.toArray()).filter(isLive)
  // As for Progression steps: a Session that no screen shows must not hold on to anything.
  const sessions = (await db.sessions.toArray()).filter(
    (session) => isLive(session) && isKept(session),
  )
  return {
    exercise: new Set([
      ...[...routines, ...sessions].flatMap((record) =>
        record.prescriptions.map((each) => each.exerciseId),
      ),
      ...sessions.flatMap((session) => session.exercises.map((each) => each.exerciseId)),
    ]),
    routine: new Set(sessions.flatMap(({ routineId }) => (routineId ? [routineId] : []))),
  }
}

/** `undefined` while loading. */
export function useUsedIds() {
  return useLiveQuery(usedIds)
}

type Archivable = StoredRecord & { archived?: boolean }

// Only what the two have in common is written here.
const tables = {
  exercise: db.exercises,
  routine: db.routines,
} as unknown as Record<Kind, EntityTable<Archivable, 'id'>>

/**
 * Archives it when it is used, and deletes it when it is not. That is decided here, in one go with
 * the change, so that nothing in use can be deleted. `inDraft` says that something not stored yet
 * holds it.
 */
export function putAway(
  kind: Kind,
  id: string,
  name: string,
  { inDraft = false } = {},
): Promise<PutAway> {
  return write(() =>
    db.transaction('rw', [db.exercises, db.routines, db.sessions], async () => {
      const used = inDraft || (await usedIds())[kind].has(id)
      if (used) await updateRecord(tables[kind], id, { archived: true })
      else await deleteRecordIf(tables[kind], id, () => true)
      return { kind, id, name, how: used ? 'archived' : 'deleted' } as const
    }),
  )
}

/**
 * An Exercise may have been deleted while nothing referred to it: it comes back as Archived, as
 * after an import (ADR 0006).
 */
async function bringBackExercises(ids: string[]) {
  for (const exercise of await db.exercises.bulkGet(ids)) {
    if (exercise && !isLive(exercise)) {
      await restoreRecord(tables.exercise, exercise.id, { archived: true })
    }
  }
}

/** Also undoes a deletion. */
export function bringBack(kind: Kind, id: string): Promise<void> {
  return write(() =>
    db.transaction('rw', [db.exercises, db.routines], async () => {
      await restoreRecord(tables[kind], id, { archived: false })
      if (kind !== 'routine') return
      const routine = await db.routines.get(id)
      await bringBackExercises(routine?.prescriptions.map((each) => each.exerciseId) ?? [])
    }),
  )
}

/** Undoes the deletion of a Session. */
export function restoreSession(id: string): Promise<void> {
  return write(() =>
    db.transaction('rw', [db.exercises, db.sessions], async () => {
      await restoreRecord(db.sessions, id, {})
      const session = await db.sessions.get(id)
      if (!session) return
      await bringBackExercises(
        [...session.prescriptions, ...session.exercises].map((each) => each.exerciseId),
      )
    }),
  )
}
