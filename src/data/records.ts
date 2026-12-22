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

export async function addRecord<T extends StoredRecord>(
  table: EntityTable<T, 'id'>,
  fields: Fields<T>,
): Promise<T> {
  const now = Date.now()
  const record = {
    ...fields,
    id: crypto.randomUUID(),
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  } as unknown as T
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
