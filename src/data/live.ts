import type { StoredRecord } from './records.ts'

/** Tombstones stay in the database, and out of everything the screens see (ADR 0003). */
export const isLive = (record: StoredRecord) => record.deletedAt === null
