// Opening an Export file (docs/export-format.md, ADR 0006).
import * as v from 'valibot'
import { rememberMergedChange, rememberOpenedBackup } from './backupNotice.ts'
import { db } from './db.ts'
import {
  exportFileMarker,
  exportFileSchema,
  exportFileV1Schema,
  exportFileV2Schema,
  exportFileV3Schema,
  exportFileV4Schema,
  type ExportFile,
} from './exportFormat.ts'
import { formatDay } from './formatDay.ts'
import { isLive } from './live.ts'
import type { PancakeMeasurement, Photo } from './measurements.ts'
import type { Plan } from './plans.ts'
import { restamp, type StoredRecord } from './records.ts'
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
  // Version 4 added Plans, Cycles and fields that may all be left out: an older file has no Plans.
  {
    schema: exportFileV3Schema,
    upgrade: (file) => ({ ...file, formatVersion: 4, plans: [], cycles: [] }),
  },
  // Version 5 added the pancake: two more lists, and fields that may all be left out.
  {
    schema: exportFileV4Schema,
    upgrade: (file) => ({ ...file, formatVersion: 5, measurements: [], photos: [] }),
  },
]

const isObject = (value: unknown): value is Unchecked =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const kinds = {
  exercises: 'Exercise',
  routines: 'Routine',
  sessions: 'Session',
  plans: 'Plan',
  cycles: 'Cycle',
  measurements: 'Pancake measurement',
  photos: 'Photo',
} as const

/** How the athlete knows a record, also one that is not valid. */
function recordName(kind: keyof typeof kinds, record: unknown, index: number) {
  const { name, startedAt, measuredAt } = isObject(record) ? record : ({} as Unchecked)
  const date = startedAt ?? measuredAt
  if (typeof name === 'string' && name) return `${kinds[kind]} “${name}”`
  // Outside these bounds a Date cannot be written out.
  if (typeof date === 'number' && Math.abs(date) <= 8.64e15)
    return `${kinds[kind]} of ${formatDay(date)}`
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

/**
 * Every record once, and in the file (maybe as a tombstone): every Exercise that is referred to, the
 * Routines of a Plan, the Plan of a Cycle and the photo of a measurement.
 */
function checkReferences(file: ExportFile) {
  const { exercises, routines, sessions, plans, cycles, measurements, photos } = file
  const lists = { exercises, routines, sessions, plans, cycles, measurements, photos }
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

  const routineIds = new Set(routines.map((routine) => routine.id))
  plans.forEach((plan, index) => {
    if (plan.routines.every(({ routineId }) => routineIds.has(routineId))) return
    const where = recordName('plans', plan, index)
    throw new ImportError(`${where} uses a Routine that is not in the file.`)
  })
  const planIds = new Set(plans.map((plan) => plan.id))
  cycles.forEach((cycle, index) => {
    if (planIds.has(cycle.planId)) return
    const where = recordName('cycles', cycle, index)
    throw new ImportError(`${where} belongs to a Plan that is not in the file.`)
  })
  const photoIds = new Set(photos.map((photo) => photo.id))
  measurements.forEach((measurement, index) => {
    if (measurement.photoId === undefined || photoIds.has(measurement.photoId)) return
    const where = recordName('measurements', measurement, index)
    throw new ImportError(`${where} uses a photo that is not in the file.`)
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

/** As the device holds them, or as a file brings them with its pictures. */
type Records = Omit<Pick<ExportFile, keyof typeof kinds>, 'photos'> & { photos: Photo[] }

const noRecords: Records = {
  exercises: [],
  routines: [],
  sessions: [],
  plans: [],
  cycles: [],
  measurements: [],
  photos: [],
}

/** The pictures of a backup, by the id of their photo. */
type Pictures = ReadonlyMap<string, ArrayBuffer>

const noPictures: Pictures = new Map()

/** The records of a file, each photo that is not deleted with its picture when there is one. */
function incomingRecords(file: ExportFile, pictures: Pictures): Records {
  return {
    ...file,
    photos: file.photos.map((photo) => {
      const bytes = isLive(photo) ? pictures.get(photo.id) : undefined
      return bytes ? { ...photo, bytes } : photo
    }),
  }
}

/**
 * Newest wins, as for every record, but a picture that one side does not have is taken from the
 * other: a photo never changes. A deleted one is left without.
 */
function matchPhotos(local: Photo[], incoming: Photo[]): Map<string, Change<Photo>> {
  const changes = matchById(local, incoming)
  for (const photo of incoming) {
    const change = changes.get(photo.id)!
    const { result } = change
    const bytes = photo.bytes ?? change.local?.bytes
    const missing = result.bytes === undefined && bytes !== undefined
    if (isLive(result) && missing)
      changes.set(photo.id, { ...change, result: { ...result, bytes } })
  }
  return changes
}

/** A photo that belongs to no measurement afterwards is removed, and leaves a tombstone. */
function removeLoosePhotos(
  local: Photo[],
  photos: Map<string, Change<Photo>>,
  measurements: PancakeMeasurement[],
  now: number,
) {
  const used = new Set(measurements.filter(isLive).map((measurement) => measurement.photoId))
  for (const photo of recordsAfter(local, photos)) {
    if (!isLive(photo) || used.has(photo.id)) continue
    const result = restamp(photo, { deletedAt: now }, Math.max(now, photo.updatedAt + 1))
    delete result.bytes
    photos.set(photo.id, { local: local.find((each) => each.id === photo.id), result })
  }
}

/** What importing this file into these records would do. It writes nothing. */
function planImport(local: Records, file: Records) {
  const exercises = matchById(local.exercises, file.exercises)
  const routines = matchById(local.routines, file.routines)
  const sessions = matchById(local.sessions, file.sessions)
  const plans = matchById(local.plans, file.plans)
  const cycles = matchById(local.cycles, file.cycles)
  const measurements = matchById(local.measurements, file.measurements)
  const photos = matchPhotos(local.photos, file.photos)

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
  removeLoosePhotos(local.photos, photos, recordsAfter(local.measurements, measurements), now)
  return { exercises, routines, sessions, plans, cycles, measurements, photos }
}

async function readDevice(): Promise<Records> {
  return {
    exercises: await db.exercises.toArray(),
    routines: await db.routines.toArray(),
    sessions: await db.sessions.toArray(),
    plans: await db.plans.toArray(),
    cycles: await db.cycles.toArray(),
    measurements: await db.measurements.toArray(),
    photos: await db.photos.toArray(),
  }
}

/** It reads only, so it also serves as the preview. */
async function planMerge(file: ExportFile, pictures: Pictures) {
  const local = await readDevice()
  return { local, plan: planImport(local, incomingRecords(file, pictures)) }
}

/**
 * Whether the file has everything that is here, so that merging it leaves nothing unsaved. A Session
 * that was started and left empty is not something to save.
 */
function holdsAll(file: ExportFile, device: Records) {
  const worthSaving = { ...device, sessions: device.sessions.filter(isKept) }
  return (Object.keys(kinds) as (keyof typeof kinds)[]).every((kind) => {
    const inFile = new Map(file[kind].map((record) => [record.id, record.updatedAt]))
    return worthSaving[kind].every(({ id, updatedAt }) => (inFile.get(id) ?? -1) >= updatedAt)
  })
}

/** Whether a Merge adds, changes or deletes something that the athlete can see. */
function bringsChanges(plan: ReturnType<typeof planImport>) {
  const { exercises, routines, sessions, plans, cycles, measurements, photos } = plan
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
    brings(sessions, (session) => isLive(session) && isKept(session)) ||
    brings(plans) ||
    brings(cycles) ||
    brings(measurements) ||
    brings(photos)
  )
}

function countOf({ local, result }: Change<StoredRecord>): keyof MergeCounts {
  // A deletion of what the device does not show changes nothing the athlete can see.
  const hidden = !isLive(result) && !(local && isLive(local))
  if (result === local || hidden) return 'unchanged'
  if (!local) return 'new'
  return isLive(result) ? 'updated' : 'deleted'
}

/** A Plan and its Cycles count as one: a Plan is updated when only a Cycle of it changes. */
function countOfPlan(
  plan: Change<Plan>,
  cycles: ReturnType<typeof planImport>['cycles'],
): keyof MergeCounts {
  const own = countOf(plan)
  if (own !== 'unchanged' || !isLive(plan.result)) return own
  const cycleChanged = [...cycles.values()].some(
    (cycle) => cycle.result.planId === plan.result.id && countOf(cycle) !== 'unchanged',
  )
  return cycleChanged ? 'updated' : own
}

function count(plan: ReturnType<typeof planImport>): MergeCounts {
  const counts: MergeCounts = { new: 0, updated: 0, deleted: 0, unchanged: 0 }
  const records: Change<StoredRecord>[] = [
    ...plan.exercises.values(),
    ...plan.routines.values(),
    ...plan.sessions.values(),
    ...plan.measurements.values(),
  ]
  for (const record of records) counts[countOf(record)] += 1
  for (const each of plan.plans.values()) counts[countOfPlan(each, plan.cycles)] += 1
  return counts
}

const tables = () => [
  db.exercises,
  db.routines,
  db.sessions,
  db.plans,
  db.cycles,
  db.measurements,
  db.photos,
]

export function previewMerge(file: ExportFile): Promise<MergeCounts> {
  return db.transaction('r', tables(), async () => count((await planMerge(file, noPictures)).plan))
}

const changed = <T>(changes: Map<string, Change<T>>) =>
  [...changes.values()].filter((each) => each.result !== each.local).map((each) => each.result)

export async function mergeImportFile(file: ExportFile, pictures = noPictures): Promise<void> {
  const { nothingElse, broughtChanges } = await write(() =>
    db.transaction('rw', tables(), async () => {
      const { local, plan } = await planMerge(file, pictures)
      // Timestamps as they are in the file: new ones would win from newer edits elsewhere.
      await db.exercises.bulkPut(changed(plan.exercises))
      await db.routines.bulkPut(changed(plan.routines))
      await db.sessions.bulkPut(changed(plan.sessions))
      await db.plans.bulkPut(changed(plan.plans))
      await db.cycles.bulkPut(changed(plan.cycles))
      await db.measurements.bulkPut(changed(plan.measurements))
      await db.photos.bulkPut(changed(plan.photos))
      return { nothingElse: holdsAll(file, local), broughtChanges: bringsChanges(plan) }
    }),
  )
  if (nothingElse) rememberOpenedBackup(file.exportedAt)
  else if (broughtChanges) rememberMergedChange()
}

/**
 * The photos of a file, those that came without a picture with the one the device has. Not that of a
 * photo that was deleted here: it is as good as gone, also while it is still stored.
 */
function withDevicePictures(photos: Photo[]): Promise<Photo[]> {
  return Promise.all(
    photos.map(async (photo) => {
      if (!isLive(photo) || photo.bytes) return photo
      const mine = await db.photos.get(photo.id)
      return mine && isLive(mine) && mine.bytes ? { ...photo, bytes: mine.bytes } : photo
    }),
  )
}

/**
 * Really removes everything, tombstones too, and puts the file's records in its place: the one
 * exception to the soft delete (ADR 0003). A picture on the device stays when a measurement of the
 * file still has that photo.
 */
export async function replaceWithImportFile(
  file: ExportFile,
  pictures = noPictures,
): Promise<void> {
  await write(() =>
    db.transaction('rw', tables(), async () => {
      // As a Merge into a device without data, so that a used Exercise comes back here too.
      const incoming = incomingRecords(file, pictures)
      // A photo that no measurement of the file has gets its tombstone here.
      incoming.photos = await withDevicePictures(incoming.photos)
      const plan = planImport(noRecords, incoming)
      await Promise.all(tables().map((table) => table.clear()))
      await db.exercises.bulkAdd(changed(plan.exercises))
      await db.routines.bulkAdd(changed(plan.routines))
      await db.sessions.bulkAdd(changed(plan.sessions))
      await db.plans.bulkAdd(changed(plan.plans))
      await db.cycles.bulkAdd(changed(plan.cycles))
      await db.measurements.bulkAdd(changed(plan.measurements))
      await db.photos.bulkAdd(changed(plan.photos))
    }),
  )
  rememberOpenedBackup(file.exportedAt)
}
