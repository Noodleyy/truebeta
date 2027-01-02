// The rows of the tables of Merge and Replace about measurements and photos
// (docs/export-format.md).
import { describe, expect, it } from 'vitest'
import sample from '../test/fixtures/export-v5.json' with { type: 'json' }
import { db } from './db.ts'
import { readBackup } from './exportFile.ts'
import {
  mergeImportFile,
  previewMerge,
  readImportFile,
  replaceWithImportFile,
} from './importFile.ts'
import {
  addMeasurement,
  deleteMeasurement,
  deletePhoto,
  removeDeletedPhotos,
  updateMeasurement,
  type MeasurementFields,
} from './measurements.ts'
import { pancakeRoutine, type Routine } from './routines.ts'

const fields: MeasurementFields = { measuredAt: 1000, angle: 61, touchPoints: [], note: '' }

const picture = (value: number) => ({
  bytes: new Uint8Array([value]).buffer,
  width: 1200,
  height: 1600,
})

/** A backup of this device: the text of the file, and the pictures beside it. */
async function backup() {
  const { file, pictures } = await readBackup()
  return { text: JSON.stringify(file), pictures }
}
type Backup = Awaited<ReturnType<typeof backup>>

const withoutPhotos = ({ text }: Backup): Backup => ({ text, pictures: new Map() })

const merge = ({ text, pictures }: Backup) => mergeImportFile(readImportFile(text), pictures)
const replace = ({ text, pictures }: Backup) =>
  replaceWithImportFile(readImportFile(text), pictures)

/** One device puts its data aside, so that the test can be another one. */
async function device() {
  const held = await Promise.all(db.tables.map((table) => table.toArray()))
  return async () => {
    await Promise.all(db.tables.map((table) => table.clear()))
    await Promise.all(db.tables.map((table, index) => table.bulkAdd(held[index]!)))
  }
}

/** Every measurement that is shown, with the picture it shows. */
async function shown() {
  const measurements = await db.measurements.toArray()
  return Promise.all(
    measurements
      .filter((each) => each.deletedAt === null)
      .sort((a, b) => a.measuredAt - b.measuredAt)
      .map(async ({ note, angle, photoId }) => {
        const photo = photoId ? await db.photos.get(photoId) : undefined
        const live = photo?.deletedAt === null
        return {
          note,
          angle,
          photo: live && photo.bytes ? new Uint8Array(photo.bytes)[0] : undefined,
        }
      }),
  )
}

const livePhotos = async () =>
  (await db.photos.toArray()).filter((photo) => photo.deletedAt === null).length

/** A moment later, so that the change after it is the newer one. */
const later = () => new Promise((resolve) => setTimeout(resolve, 5))

/** A phone and a tablet that both hold one measurement with photo 1. */
async function shared() {
  const measurement = await addMeasurement(fields, picture(1))
  await later()
  return measurement
}

/** Ids come back from the database in their own order. */
const byId = (list: { id: string }[]) => [...list].sort((a, b) => a.id.localeCompare(b.id))

describe('the Export file', () => {
  it('holds measurements, and photos without their pictures', async () => {
    const { photoId } = await addMeasurement(fields, picture(1))

    const { file, pictures } = await readBackup()

    expect(file.formatVersion).toBe(5)
    expect(file.measurements).toHaveLength(1)
    expect(file.photos).toHaveLength(1)
    expect(file.photos[0]).not.toHaveProperty('bytes')
    expect([...pictures.keys()]).toEqual([photoId])
  })

  it('never holds the picture of a deleted photo, also while Undo is still there', async () => {
    const { id } = await addMeasurement(fields, picture(1))
    await deletePhoto(id)

    const { file, pictures } = await readBackup()

    expect(file.photos).toHaveLength(1)
    expect(pictures.size).toBe(0)
  })
})

describe('the version 5 sample file', () => {
  it('is stored as it is, with its photos still without pictures', async () => {
    await merge({ text: JSON.stringify(sample), pictures: new Map() })

    const { file } = await readBackup()
    expect(byId(file.exercises)).toEqual(byId(sample.exercises))
    expect(file.routines).toEqual(sample.routines)
    expect(file.sessions).toEqual(sample.sessions)
    expect(file.measurements).toEqual(sample.measurements)
    expect(file.photos).toEqual(sample.photos)
  })

  it('takes a picture only for a photo that is not deleted', async () => {
    const pictures = new Map(sample.photos.map((photo) => [photo.id, picture(7).bytes]))

    await merge({ text: JSON.stringify(sample), pictures })

    const stored = await db.photos.orderBy('id').toArray()
    expect(stored.map((photo) => photo.bytes !== undefined)).toEqual([true, false])
  })

  it('counts a measurement like any record', async () => {
    const counts = await previewMerge(readImportFile(JSON.stringify(sample)))
    const without = await previewMerge(
      readImportFile(JSON.stringify({ ...sample, measurements: [], photos: [] })),
    )

    // The third one is a tombstone.
    expect(counts.new - without.new).toBe(2)
    expect(counts.unchanged - without.unchanged).toBe(1)
  })
})

const refusal = (change: (file: typeof sample) => void) => () => {
  const file = structuredClone(sample)
  change(file)
  readImportFile(JSON.stringify(file))
}

describe('reading measurements', () => {
  it('refuses a measurement that refers to a photo that is not in the list', () => {
    expect(refusal((file) => file.photos.splice(0, 1))).toThrow(
      /^Pancake measurement of .* uses a photo that is not in the file\.$/,
    )
  })

  it('refuses one without an angle and without a Touch point', () => {
    expect(refusal((file) => void (file.measurements[1]!.touchPoints = []))).toThrow(
      /^Pancake measurement of .* is not valid/,
    )
  })

  it('refuses a photo that brings its bytes in the JSON file', () => {
    expect(refusal((file) => void Object.assign(file.photos[0]!, { bytes: 'abc' }))).toThrow(
      'is not valid: check “bytes”',
    )
  })

  it('refuses a measurement or a photo that is in the file twice', () => {
    expect(refusal((file) => file.photos.push(file.photos[0]!))).toThrow('in the file twice')
    expect(refusal((file) => file.measurements.push(file.measurements[0]!))).toThrow(
      'in the file twice',
    )
  })

  it('refuses a tempo beside tensing and relaxing', () => {
    expect(
      refusal((file) => void Object.assign(file.routines[0]!.prescriptions[0]!, { tempo: '2310' })),
    ).toThrow('is not valid')
  })

  it.each([0, 61, 2.5])('refuses %s seconds of tensing', (tense) => {
    expect(
      refusal((file) => {
        Object.assign(file.routines[0]!.prescriptions[0]!, { tensing: { tense, relax: 5 } })
      }),
    ).toThrow('is not valid')
  })
})

describe('a Merge', () => {
  it.each(['into the phone', 'into the tablet'])(
    'keeps a photo deleted on the phone, and the note changed later on the tablet, %s',
    async (direction) => {
      const { id } = await shared()
      const start = await device()
      await deletePhoto(id)
      await removeDeletedPhotos()
      const phone = await device()
      const phoneFile = await backup()
      await later()
      await start()
      await updateMeasurement(id, { ...fields, note: 'wide' })
      const tabletFile = await backup()

      if (direction === 'into the phone') {
        await phone()
        await merge(tabletFile)
      } else {
        await merge(phoneFile)
      }

      expect(await shown()).toEqual([{ note: 'wide', angle: 61, photo: undefined }])
      expect(await livePhotos()).toBe(0)
      expect((await db.photos.toArray()).filter((photo) => photo.bytes)).toEqual([])
    },
  )

  it.each(['into the phone', 'into the tablet'])(
    'gives the measurement of the tablet without a photo when the phone replaced it first, %s',
    async (direction) => {
      const { id } = await shared()
      const start = await device()
      await updateMeasurement(id, fields, picture(2))
      const phone = await device()
      const phoneFile = await backup()
      await later()
      await start()
      await updateMeasurement(id, { ...fields, note: 'tablet' })
      const tabletFile = await backup()

      if (direction === 'into the phone') {
        await phone()
        await merge(tabletFile)
      } else {
        await merge(phoneFile)
      }

      expect(await shown()).toEqual([{ note: 'tablet', angle: 61, photo: undefined }])
      expect(await livePhotos()).toBe(0)
    },
  )

  it('leaves the photos of the device when the file has none', async () => {
    const { id } = await shared()
    const file = withoutPhotos(await backup())

    await merge(file)
    expect(await shown()).toMatchObject([{ photo: 1 }])

    await updateMeasurement(id, { ...fields, note: 'changed' })
    await merge(withoutPhotos(await backup()))
    expect(await shown()).toMatchObject([{ note: 'changed', photo: 1 }])
  })

  it('brings a new measurement in without its photo, and fills it in from a later backup', async () => {
    await shared()
    const full = await backup()
    await Promise.all(db.tables.map((table) => table.clear()))

    await merge(withoutPhotos(full))
    expect(await shown()).toMatchObject([{ angle: 61, photo: undefined }])

    await merge(full)
    expect(await shown()).toMatchObject([{ angle: 61, photo: 1 }])
  })

  it('removes a measurement with its photo, and does not bring it back', async () => {
    const { id } = await shared()
    const before = await backup()
    await deleteMeasurement(id)
    const after = await backup()

    await merge(before)
    expect(await shown()).toEqual([])
    expect(await livePhotos()).toBe(0)

    await Promise.all(db.tables.map((table) => table.clear()))
    await merge(before)
    await merge(after)
    expect(await shown()).toEqual([])
    expect(await livePhotos()).toBe(0)
  })

  it('removes with a tombstone a photo that belongs to no measurement afterwards', async () => {
    const { id } = await shared()
    const start = await device()
    await deleteMeasurement(id)
    const deleted = await backup()
    await start()
    await updateMeasurement(id, fields, picture(2))
    await db.measurements.update(id, { updatedAt: 1 })

    await merge(deleted)

    expect(await shown()).toEqual([])
    expect(await livePhotos()).toBe(0)
    expect(await db.photos.count()).toBe(2)
  })

  it('keeps two pancake plans, of which the one made last is on the page', () => {
    const routine = (id: string, createdAt: number, more: Partial<Routine> = {}) =>
      ({ id, createdAt, deletedAt: null, pancake: { rhythm: 5 }, ...more }) as Routine
    const old = routine('old', 1)
    const newer = routine('new', 2)
    const other = routine('other', 3)
    delete other.pancake

    expect(pancakeRoutine([newer, other, old])).toBe(newer)
    expect(pancakeRoutine([old, { ...newer, archived: true }])).toBe(old)
    expect(pancakeRoutine([old, { ...newer, deletedAt: 4 }])).toBe(old)
    expect(pancakeRoutine([other])).toBeUndefined()
  })
})

describe('a Replace', () => {
  it('keeps a photo of the device whose measurement in the file still has it', async () => {
    await shared()
    const file = withoutPhotos(await backup())

    await replace(file)

    expect(await shown()).toMatchObject([{ photo: 1 }])
  })

  it('removes the photos the file does not have', async () => {
    const { id } = await shared()
    const old = withoutPhotos(await backup())
    await updateMeasurement(id, fields, picture(2))
    await addMeasurement({ ...fields, measuredAt: 2000 }, picture(3))

    await replace(old)

    expect(await shown()).toEqual([{ note: '', angle: 61, photo: undefined }])
    expect(await db.photos.count()).toBe(1)
  })

  it('removes every measurement and photo for a file without any', async () => {
    await shared()

    await replace({
      text: JSON.stringify({ ...sample, measurements: [], photos: [] }),
      pictures: new Map(),
    })

    expect(await db.measurements.count()).toBe(0)
    expect(await db.photos.count()).toBe(0)
  })

  it('can bring back a deleted photo from an older backup', async () => {
    const { id } = await shared()
    const old = await backup()
    await deletePhoto(id)
    await removeDeletedPhotos()

    await replace(old)

    expect(await shown()).toMatchObject([{ photo: 1 }])
  })

  it('does not bring back a deleted photo from a backup without pictures', async () => {
    const { id } = await shared()
    const old = withoutPhotos(await backup())
    await deletePhoto(id)

    await replace(old)

    expect(await shown()).toMatchObject([{ photo: undefined }])
  })

  it('removes a photo of the device that the file holds as deleted', async () => {
    const { id } = await shared()
    const start = await device()
    await deletePhoto(id)
    const deleted = withoutPhotos(await backup())
    await start()

    await replace(deleted)

    expect(await shown()).toMatchObject([{ photo: undefined }])
    expect((await db.photos.toArray()).filter((photo) => photo.bytes)).toEqual([])
  })
})
