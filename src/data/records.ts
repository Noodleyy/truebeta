import type { EntityTable } from 'dexie'
import { write } from './storage.ts'

/** What every stored record carries, stamped here and nowhere else (ADR 0003). */
export interface StoredRecord {
  id: string
  createdAt: number
  updatedAt: number
  deletedAt: number | null
}

type Fields<T> = Omit<T, keyof StoredRecord>

/** A new record, stamped and not yet stored: for a write of more than one in one transaction. */
export function newRecord<T extends StoredRecord>(fields: Fields<T>, now = Date.now()): T {
  return {
    ...fields,
    id: crypto.randomUUID(),
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  } as unknown as T
}

/** A stored record as it is written whole after a change, for where `update` will not do. */
export const restamp = <T extends StoredRecord>(
  record: T,
  changes: Partial<T>,
  now = Date.now(),
): T => ({ ...record, ...changes, updatedAt: now })

export async function addRecord<T extends StoredRecord>(
  table: EntityTable<T, 'id'>,
  fields: Fields<T>,
): Promise<T> {
  const record = newRecord<T>(fields)
  await write(() => table.add(record))
  return record
}

export async function updateRecord<T extends StoredRecord>(
  table: EntityTable<T, 'id'>,
  id: string,
  changes: Partial<Fields<T>>,
): Promise<void> {
  const stamped = { ...changes, updatedAt: Date.now() } as unknown as Parameters<
    typeof table.update
  >[1]
  await write(() => table.update(id as Parameters<typeof table.update>[0], stamped))
}

/** A change worked out from the record as it is stored, so that two quick ones both count. */
export async function changeRecord<T extends StoredRecord>(
  table: EntityTable<T, 'id'>,
  id: string,
  change: (record: T) => Partial<Fields<T>>,
): Promise<void> {
  await write(() =>
    table.db.transaction('rw', table.name, async () => {
      const record = await table.where(':id').equals(id).first()
      if (!record) return
      const changes = change(record)
      if (Object.keys(changes).length > 0) await updateRecord(table, id, changes)
    }),
  )
}

/** Takes a tombstone away, and changes the rest along with it. */
export async function restoreRecord<T extends StoredRecord>(
  table: EntityTable<T, 'id'>,
  id: string,
  changes: Partial<Fields<T>>,
): Promise<void> {
  await updateRecord(table, id, { ...changes, deletedAt: null })
}

/** Leaves a tombstone (ADR 0003). */
export async function deleteRecordIf<T extends StoredRecord>(
  table: EntityTable<T, 'id'>,
  id: string,
  condition: (record: T) => boolean,
): Promise<void> {
  await changeRecord(table, id, (record) =>
    condition(record) ? ({ deletedAt: Date.now() } as unknown as Partial<Fields<T>>) : {},
  )
}
