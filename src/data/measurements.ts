// Pancake measurements and their photos. A photo has a table of its own, so that lists of
// measurements never load a picture (ADR 0010).
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db.ts'
import { isLive } from './live.ts'
import { deleteRecordIf, newRecord, restamp, restoreRecord, type StoredRecord } from './records.ts'
import { write } from './storage.ts'

/** The parts of the body that can touch the floor in a pancake, in the order they are shown. */
export const touchPoints = ['forehead', 'nose', 'chin', 'chest', 'belly'] as const

export type TouchPoint = (typeof touchPoints)[number]

/** A place on a photo, both numbers as a part of the photo's width. */
interface Point {
  x: number
  y: number
}

/** Where the athlete put the points. Kept with the measurement: they outlive the photo. */
interface PlacedPoints {
  hip: Point
  shoulder: Point
  /** Two points of a floor that is not level on the photo. Left out when it is. */
  floor?: [Point, Point]
  /** The height of the photo, as a part of its width. */
  photoHeight: number
}

export interface PancakeMeasurement extends StoredRecord {
  measuredAt: number
  /** The Pancake angle in whole degrees. Left out with only Touch points. */
  angle?: number
  /** Those that are ticked: one that is not here does not touch. */
  touchPoints: TouchPoint[]
  points?: PlacedPoints
  /** Which way the feet point on the photo. */
  feet?: 'left' | 'right'
  /** Of its photo, also when that one was deleted since. Left out without one. */
  photoId?: string
  note: string
}

export interface Photo extends StoredRecord {
  width: number
  height: number
  /**
   * The JPEG. Never a Blob. Left out once a deleted photo was really removed, and for one that came
   * from a backup without its picture.
   */
  bytes?: ArrayBuffer
}

export type MeasurementFields = Omit<PancakeMeasurement, keyof StoredRecord | 'photoId'>

export interface NewPhoto {
  bytes: ArrayBuffer
  width: number
  height: number
}

/** A measurement needs an angle or at least one Touch point: a photo alone is not one. */
export const measuresSomething = ({
  angle,
  touchPoints,
}: Pick<PancakeMeasurement, 'angle' | 'touchPoints'>) =>
  angle !== undefined || touchPoints.length > 0

function checkMeasures(fields: MeasurementFields) {
  if (!measuresSomething(fields)) throw new Error('A measurement needs an angle or a Touch point')
}

/** The measurements that are not deleted, the oldest first. `undefined` while loading. */
export function useMeasurements(): PancakeMeasurement[] | undefined {
  return useLiveQuery(async () => {
    const all = await db.measurements.toArray()
    return all.filter(isLive).sort((a, b) => a.measuredAt - b.measuredAt)
  })
}

/** `undefined` while loading, `null` when there is no such measurement. */
export function useMeasurement(id: string): PancakeMeasurement | null | undefined {
  return useLiveQuery(async () => {
    const measurement = await db.measurements.get(id)
    return measurement && isLive(measurement) ? measurement : null
  }, [id])
}

/** `undefined` while loading, `null` without a picture to show. */
export function usePhoto(id: string): (Photo & { bytes: ArrayBuffer }) | null | undefined {
  return useLiveQuery(async () => {
    const photo = await db.photos.get(id)
    return photo && isLive(photo) && photo.bytes ? { ...photo, bytes: photo.bytes } : null
  }, [id])
}

export async function addMeasurement(
  fields: MeasurementFields,
  picture?: NewPhoto,
): Promise<PancakeMeasurement> {
  checkMeasures(fields)
  const photo = picture && newRecord<Photo>(picture)
  const measurement = newRecord<PancakeMeasurement>({
    ...fields,
    ...(photo && { photoId: photo.id }),
  })
  await write(() =>
    db.transaction('rw', [db.measurements, db.photos], async () => {
      if (photo) await db.photos.add(photo)
      await db.measurements.add(measurement)
    }),
  )
  return measurement
}

/**
 * Sets or takes away the tombstone of a photo. By writing the whole record: Dexie's `update` copies
 * it, and that copy does not always keep the bytes. Says whether there was something to change.
 */
async function setPhotoDeleted(id: string | undefined, deleted: boolean): Promise<boolean> {
  const photo = id === undefined ? undefined : await db.photos.get(id)
  if (!photo || isLive(photo) !== deleted) return false
  const now = Date.now()
  await db.photos.put(restamp(photo, { deletedAt: deleted ? now : null }, now))
  return true
}

/**
 * Puts the fields in the place of the old ones, so that what is left out goes. With a picture that
 * one takes the place of the photo, and the old one is really gone at once.
 */
export async function updateMeasurement(
  id: string,
  fields: MeasurementFields,
  picture?: NewPhoto,
): Promise<void> {
  checkMeasures(fields)
  await write(() =>
    db.transaction('rw', [db.measurements, db.photos], async () => {
      const stored = await db.measurements.get(id)
      if (!stored) return
      let { photoId } = stored
      if (picture) {
        if (await setPhotoDeleted(photoId, true)) await removePicture(photoId!)
        const photo = newRecord<Photo>(picture)
        await db.photos.add(photo)
        photoId = photo.id
      }
      const { createdAt, deletedAt } = stored
      // Not a merge with what was stored: what is left out has to go.
      await db.measurements.put(
        restamp<PancakeMeasurement>(
          { ...fields, id, createdAt, deletedAt, updatedAt: 0 },
          photoId === undefined ? {} : { photoId },
        ),
      )
    }),
  )
}

/** What one deletion took away, to undo it. */
export interface DeletedMeasurement {
  id: string
  /** Its photo, when that went with it. */
  photoId?: string
}

/** With its photo. Both leave a tombstone at once; the picture stays until Undo is gone. */
export function deleteMeasurement(id: string): Promise<DeletedMeasurement> {
  return write(() =>
    db.transaction('rw', [db.measurements, db.photos], async () => {
      const photoId = (await db.measurements.get(id))?.photoId
      await deleteRecordIf(db.measurements, id, isLive)
      return (await setPhotoDeleted(photoId, true)) ? { id, photoId: photoId! } : { id }
    }),
  )
}

export function restoreMeasurement({ id, photoId }: DeletedMeasurement): Promise<void> {
  return write(() =>
    db.transaction('rw', [db.measurements, db.photos], async () => {
      await restoreRecord(db.measurements, id, {})
      await setPhotoDeleted(photoId, false)
    }),
  )
}

/** Only the photo: the angle, the Touch points and the placed points stay. */
export function deletePhoto(measurementId: string): Promise<void> {
  return write(() =>
    db.transaction('rw', [db.measurements, db.photos], async () => {
      await setPhotoDeleted((await db.measurements.get(measurementId))?.photoId, true)
    }),
  )
}

export function restorePhoto(measurementId: string): Promise<void> {
  return write(() =>
    db.transaction('rw', [db.measurements, db.photos], async () => {
      await setPhotoDeleted((await db.measurements.get(measurementId))?.photoId, false)
    }),
  )
}

/** Without a new `updatedAt`: the tombstone was the change. */
const dropPicture = (photo: Photo) => {
  delete photo.bytes
}

const removePicture = (id: string) => db.photos.where('id').equals(id).modify(dropPicture)

/**
 * Really removes the picture of one measurement's deleted photo, once its Undo is gone. Another
 * Undo that is still there keeps its picture.
 */
export async function removeDeletedPhoto(measurementId: string): Promise<void> {
  const photoId = (await db.measurements.get(measurementId))?.photoId
  const photo = photoId === undefined ? undefined : await db.photos.get(photoId)
  if (photo && !isLive(photo)) await removePicture(photo.id)
}

/**
 * Really removes the picture of every deleted photo, for the start of the app: it may have been
 * closed while an Undo was still there.
 */
export async function removeDeletedPhotos(): Promise<void> {
  // Only a tombstone is in this index: the other pictures are not read. Not through `write`, which
  // would ask the browser to keep the data of an athlete who has done nothing yet.
  await db.photos.where('deletedAt').above(0).modify(dropPicture)
}
