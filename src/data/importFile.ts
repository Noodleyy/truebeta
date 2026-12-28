// Opening an Export file (docs/export-format.md, ADR 0006).
import * as v from 'valibot'
import { rememberMergedChange, rememberOpenedBackup } from './backupNotice.ts'
import { db } from './db.ts'
import {
  exportFileMarker,
  exportFileSchema,
  exportFileV1Schema,
  exportFileV2Schema,
  type ExportFile,
} from './exportFormat.ts'
import { formatDay } from './formatDay.ts'
import { isLive } from './live.ts'
import type { StoredRecord } from './records.ts'
import type { Routine } from './routines.ts'
import { isKept, type Session } from './sessions.ts'
import { write } from './storage.ts'

/** Why a file cannot be imported, in words for the athlete. Nothing was written. */
export class ImportError extends Error {
  override name = 'ImportError'
}

type Unchecked = Record<string, unknown>

/** An older format version: its own strict schema, and the step to the version after it. */
interface OlderVersion {
  schema: v.GenericSchema
  upgrade: (file: Unchecked) => Unchecked
}

// The first one is version 1. A new format version adds the one it replaces here (ADR 0006).
const olderVersions: OlderVersion[] = [
  // Version 2 added the optional RPE: a version 1 file has nothing to fill in.
  { schema: exportFileV1Schema, upgrade: (file) => ({ ...file, formatVersion: 2 }) },
  // Version 3 added that an Exercise does not use Added weight: left out, it does.
  { schema: exportFileV2Schema, upgrade: (file) => ({ ...file, formatVersion: 3 }) },
]

const isObject = (value: unknown): value is Unchecked =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const kinds = { exercises: 'Exercise', routines: 'Routine', sessions: 'Session' } as const

/** How the athlete knows a record, also one that is not valid. */
function recordName(kind: keyof typeof kinds, record: unknown, index: number) {
  const { name, startedAt } = isObject(record) ? record : ({} as Unchecked)
  if (typeof name === 'string' && name) return `${kinds[kind]} “${name}”`
  // Outside these bounds a Date cannot be written out.
  if (typeof startedAt === 'number' && Math.abs(startedAt) <= 8.64e15)
    return `${kinds[kind]} of ${formatDay(startedAt)}`
  return `${kinds[kind]} number ${index + 1}`
}

function check<T>(schema: v.GenericSchema<unknown, T>, file: unknown): T {
  const result = v.safeParse(schema, file, { abortEarly: true })
  if (result.success) return result.output

  const path = result.issues[0].path?.map((item) => item.key as string | number) ?? []
  const [list, index] = path
  const inRecord = typeof list === 'string' && list in kinds && typeof index === 'number'
  const record = inRecord
    ? (file as Record<string, unknown[]>)[list]![index]
    : (undefined as unknown)
  const where = inRecord ? recordName(list as keyof typeof kinds, record, index) : 'The file'
  const field = path.slice(inRecord ? 2 : 0).join('.')
  throw new ImportError(`${where} is not valid${field && `: check “${field}”`}.`)
}

/** Takes an older file up to the version after the last of the steps, one at a time. */
export function upgradeFile(file: Unchecked, steps = olderVersions): Unchecked {
  return steps.slice((file.formatVersion as number) - 1).reduce((older, { schema, upgrade }) => {
    check(schema, older)
    return upgrade(older)
  }, file)
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

/** Every record once, and every Exercise that is referred to in the file (maybe as a tombstone). */
function checkReferences({ exercises, routines, sessions }: ExportFile) {
  const lists = { exercises, routines, sessions }
  for (const kind of Object.keys(kinds) as (keyof typeof kinds)[]) {
    const seen = new Set<string>()
    lists[kind].forEach((record, index) => {
      if (seen.has(record.id))
        throw new ImportError(`${recordName(kind, record, index)} is in the file twice.`)
      seen.add(record.id)
    })
  }

  const known = new Set(exercises.map((exercise) => exercise.id))
  const missing = (used: Set<string>) => [...used].some((id) => !known.has(id))
  const fail = (where: string) => {
    throw new ImportError(`${where} uses an Exercise that is not in the file.`)
  }
  routines.forEach((routine, index) => {
    if (missing(usedExerciseIds([routine], []))) fail(recordName('routines', routine, index))
  })
  sessions.forEach((session, index) => {
    if (missing(usedExerciseIds([], [session]))) fail(recordName('sessions', session, index))
  })
}

/** The whole file, checked before anything is written. Throws an `ImportError`. */
export function readImportFile(text: string): ExportFile {
  const file = parseJson(text)
  const version = isObject(file) && file.format === exportFileMarker ? file.formatVersion : 0
  if (!isObject(file) || typeof version !== 'number' || !Number.isInteger(version) || version < 1)
    throw new ImportError('This file is not a backup made by this app.')
  if (version > olderVersions.length + 1)
    throw new ImportError(
      'This backup comes from a newer version of the app. Update the app first, then open it again.',
    )
  const current = check(exportFileSchema, upgradeFile(file))
  checkReferences(current)
  return current
}

/** How many records of the file a Merge adds, changes, deletes and leaves alone. */
export interface MergeCounts {
  new: number
  updated: number
  deleted: number
  unchanged: number
}

interface Change<T> {
  local: T | undefined
  /** What the device holds afterwards. The same object as `local` when nothing changes. */
  result: T
}

/** By `id`, the newest `updatedAt` wins as a whole, and a tie keeps the one on the device. */
function matchById<T extends StoredRecord>(local: T[], incoming: T[]): Map<string, Change<T>> {
  const byId = new Map(local.map((record) => [record.id, record]))
  return new Map(
    incoming.map((record) => {
      const mine = byId.get(record.id)
      const result = mine && mine.updatedAt >= record.updatedAt ? mine : record
      return [record.id, { local: mine, result }]
    }),
  )
}

/** The Exercises that the live Routines and Sessions refer to. */
function usedExerciseIds(routines: Routine[], sessions: Session[]): Set<string> {
  return new Set(
    [
      ...routines.filter(isLive).flatMap((routine) => routine.prescriptions),
      ...sessions
        .filter(isLive)
        .flatMap((session) => [...session.prescriptions, ...session.exercises]),
    ].map((each) => each.exerciseId),
  )
}

/** As the records are after the import. */
function recordsAfter<T extends StoredRecord>(local: T[], changes: Map<string, Change<T>>): T[] {
  const results = [...changes.values()].map((change) => change.result)
  return [...local.filter((record) => !changes.has(record.id)), ...results]
}

type Records = Pick<ExportFile, 'exercises' | 'routines' | 'sessions'>

const noRecords: Records = { exercises: [], routines: [], sessions: [] }

/** What importing this file into these records would do. It writes nothing. */
function planImport(local: Records, file: ExportFile) {
  const exercises = matchById(local.exercises, file.exercises)
  const routines = matchById(local.routines, file.routines)
  const sessions = matchById(local.sessions, file.sessions)

  const used = usedExerciseIds(
    recordsAfter(local.routines, routines),
    recordsAfter(local.sessions, sessions),
  )
  const now = Date.now()
  for (const exercise of recordsAfter(local.exercises, exercises)) {
    if (isLive(exercise) || !used.has(exercise.id)) continue
    // A newer `updatedAt`, also from a device with a fast clock, or the deletion would win again.
    exercises.set(exercise.id, {
      local: local.exercises.find((each) => each.id === exercise.id),
      result: {
        ...exercise,
        deletedAt: null,
        archived: true,
        updatedAt: Math.max(now, exercise.updatedAt + 1),
      },
    })
  }
  return { exercises, routines, sessions }
}

/** It reads only, so it also serves as the preview. */
async function planMerge(file: ExportFile) {
  const local = {
    exercises: await db.exercises.toArray(),
    routines: await db.routines.toArray(),
    sessions: await db.sessions.toArray(),
  }
  return { local, plan: planImport(local, file) }
}

/**
 * Whether the file has everything that is here, so that merging it leaves nothing unsaved. A Session
 * that was started and left empty is not something to save.
 */
function holdsAll(file: Records, device: Records) {
  const worthSaving = { ...device, sessions: device.sessions.filter(isKept) }
  return (Object.keys(kinds) as (keyof typeof kinds)[]).every((kind) => {
    const inFile = new Map(file[kind].map((record) => [record.id, record.updatedAt]))
    return worthSaving[kind].every(({ id, updatedAt }) => (inFile.get(id) ?? -1) >= updatedAt)
  })
}

/** Whether a Merge adds, changes or deletes something that the athlete can see. */
function bringsChanges({ exercises, routines, sessions }: ReturnType<typeof planImport>) {
  const brings = <T extends StoredRecord>(
    changes: Map<string, Change<T>>,
    shown: (record: T) => boolean = isLive,
  ) =>
    [...changes.values()].some(
      ({ local, result }) =>
        result !== local && (shown(result) || (local !== undefined && shown(local))),
    )
  return (
    brings(exercises) ||
    brings(routines) ||
    brings(sessions, (session) => isLive(session) && isKept(session))
  )
}

function count(plan: ReturnType<typeof planImport>): MergeCounts {
  const counts: MergeCounts = { new: 0, updated: 0, deleted: 0, unchanged: 0 }
  const changes: Change<StoredRecord>[] = [
    ...plan.exercises.values(),
    ...plan.routines.values(),
    ...plan.sessions.values(),
  ]
  for (const { local, result } of changes) {
    // A deletion of what the device does not show changes nothing the athlete can see.
    const hidden = !isLive(result) && !(local && isLive(local))
    if (result === local || hidden) counts.unchanged += 1
    else if (!local) counts.new += 1
    else if (!isLive(result)) counts.deleted += 1
    else counts.updated += 1
  }
  return counts
}

const tables = () => [db.exercises, db.routines, db.sessions]

export function previewMerge(file: ExportFile): Promise<MergeCounts> {
  return db.transaction('r', tables(), async () => count((await planMerge(file)).plan))
}

const changed = <T>(changes: Map<string, Change<T>>) =>
  [...changes.values()].filter((each) => each.result !== each.local).map((each) => each.result)

export async function mergeImportFile(file: ExportFile): Promise<void> {
  const { nothingElse, broughtChanges } = await write(() =>
    db.transaction('rw', tables(), async () => {
      const { local, plan } = await planMerge(file)
      // Timestamps as they are in the file: new ones would win from newer edits elsewhere.
      await db.exercises.bulkPut(changed(plan.exercises))
      await db.routines.bulkPut(changed(plan.routines))
      await db.sessions.bulkPut(changed(plan.sessions))
      return { nothingElse: holdsAll(file, local), broughtChanges: bringsChanges(plan) }
    }),
  )
  if (nothingElse) rememberOpenedBackup(file.exportedAt)
  else if (broughtChanges) rememberMergedChange()
}

/**
 * Really removes everything, tombstones too, and puts the file's records in its place: the one
 * exception to the soft delete (ADR 0003).
 */
export async function replaceWithImportFile(file: ExportFile): Promise<void> {
  await write(() =>
    db.transaction('rw', tables(), async () => {
      // As a Merge into a device without data, so that a used Exercise comes back here too.
      const plan = planImport(noRecords, file)
      await Promise.all(tables().map((table) => table.clear()))
      await db.exercises.bulkAdd(changed(plan.exercises))
      await db.routines.bulkAdd(changed(plan.routines))
      await db.sessions.bulkAdd(changed(plan.sessions))
    }),
  )
  rememberOpenedBackup(file.exportedAt)
}
