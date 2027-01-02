import { renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { db } from './db.ts'
import {
  addMeasurement,
  deleteMeasurement,
  deletePhoto,
  removeDeletedPhoto,
  removeDeletedPhotos,
  restoreMeasurement,
  restorePhoto,
  updateMeasurement,
  useMeasurement,
  useMeasurements,
  usePhoto,
  type MeasurementFields,
} from './measurements.ts'

const fields: MeasurementFields = {
  measuredAt: 1_800_000_000_000,
  angle: 61,
  touchPoints: [],
  note: '',
}

const picture = (...values: number[]) => ({
  bytes: new Uint8Array(values).buffer,
  width: 1200,
  height: 1600,
})

/** What the athlete would see: the measurements, and the photo of one. */
async function shownMeasurements() {
  const { result, unmount } = renderHook(useMeasurements)
  await waitFor(() => expect(result.current).toBeDefined())
  unmount()
  return result.current!
}

async function shownPhoto(id: string) {
  const { result, unmount } = renderHook(() => usePhoto(id))
  await waitFor(() => expect(result.current).not.toBeUndefined())
  unmount()
  const photo = result.current!
  return photo && [...new Uint8Array(photo.bytes)]
}

const storedBytes = async () => (await db.photos.toArray()).filter((photo) => photo.bytes).length

describe('a measurement', () => {
  it('is listed by date, the oldest first, with its photo kept apart', async () => {
    const later = await addMeasurement({ ...fields, measuredAt: 2000 }, picture(1, 2))
    const earlier = await addMeasurement({ ...fields, measuredAt: 1000 })

    expect((await shownMeasurements()).map((each) => each.id)).toEqual([earlier.id, later.id])
    expect(later).not.toHaveProperty('bytes')
    expect(await shownPhoto(later.photoId!)).toEqual([1, 2])
  })

  it.each([
    ['an angle alone', { angle: -3, touchPoints: [] }],
    ['a Touch point alone', { touchPoints: ['chin' as const] }],
  ])('can be stored with %s', async (_, what) => {
    await addMeasurement({ measuredAt: 1, note: '', ...what })

    expect(await shownMeasurements()).toMatchObject([what])
  })

  it('cannot be stored without an angle and without a Touch point', async () => {
    const empty = { measuredAt: 1, note: '', touchPoints: [] }

    await expect(addMeasurement(empty, picture(1))).rejects.toThrow()

    expect(await shownMeasurements()).toEqual([])
    expect(await db.photos.count()).toBe(0)
  })

  it('cannot lose its last angle or Touch point', async () => {
    const { id } = await addMeasurement(fields)

    await expect(
      updateMeasurement(id, { measuredAt: 1, note: '', touchPoints: [] }),
    ).rejects.toThrow()

    expect(await shownMeasurements()).toMatchObject([{ angle: 61 }])
  })

  it('takes away what is left out on a change, and keeps its photo', async () => {
    const { id, photoId } = await addMeasurement(fields, picture(1))

    await updateMeasurement(id, { measuredAt: 5, note: 'wide', touchPoints: ['belly'] })

    const { result } = renderHook(() => useMeasurement(id))
    await waitFor(() => expect(result.current).toMatchObject({ note: 'wide', photoId }))
    expect(result.current).not.toHaveProperty('angle')
  })

  it('has its old photo really gone once another one is saved', async () => {
    const { id, photoId } = await addMeasurement(fields, picture(1))

    await updateMeasurement(id, fields, picture(2))

    const [now] = await shownMeasurements()
    expect(await shownPhoto(now!.photoId!)).toEqual([2])
    expect(await shownPhoto(photoId!)).toBeNull()
    expect(await storedBytes()).toBe(1)
  })
})

describe('deleting', () => {
  it('takes a measurement and its photo away at once, and Undo brings both back', async () => {
    const { id, photoId } = await addMeasurement(fields, picture(1))

    const deleted = await deleteMeasurement(id)
    expect(await shownMeasurements()).toEqual([])
    expect(await shownPhoto(photoId!)).toBeNull()

    await restoreMeasurement(deleted)
    expect(await shownMeasurements()).toHaveLength(1)
    expect(await shownPhoto(photoId!)).toEqual([1])
  })

  it('takes only the photo away, and Undo brings it back', async () => {
    const { id, photoId } = await addMeasurement(fields, picture(1))

    await deletePhoto(id)
    expect(await shownMeasurements()).toMatchObject([{ angle: 61 }])
    expect(await shownPhoto(photoId!)).toBeNull()

    await restorePhoto(id)
    expect(await shownPhoto(photoId!)).toEqual([1])
  })

  it('does not bring back with a measurement a photo that was deleted before', async () => {
    const { id, photoId } = await addMeasurement(fields, picture(1))
    await deletePhoto(id)

    await restoreMeasurement(await deleteMeasurement(id))

    expect(await shownPhoto(photoId!)).toBeNull()
  })

  it('removes the picture of one deletion, and keeps that of another with its Undo', async () => {
    const first = await addMeasurement(fields, picture(1))
    const second = await addMeasurement(fields, picture(2))
    await deletePhoto(first.id)
    await deletePhoto(second.id)

    await removeDeletedPhoto(first.id)
    await restorePhoto(second.id)

    expect(await shownPhoto(second.photoId!)).toEqual([2])
    expect(await storedBytes()).toBe(1)
  })

  it('removes the picture once Undo is gone, also after the app was closed', async () => {
    const kept = await addMeasurement(fields, picture(1))
    const { id } = await addMeasurement(fields, picture(2))
    await deleteMeasurement(id)
    expect(await storedBytes()).toBe(2)

    db.close()
    await db.open()
    await removeDeletedPhotos()

    expect(await storedBytes()).toBe(1)
    expect(await shownPhoto(kept.photoId!)).toEqual([1])
  })
})
