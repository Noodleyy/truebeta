import { db } from '../data/db.ts'
import { addMeasurement, type MeasurementFields, type NewPhoto } from '../data/measurements.ts'

/** Midday on that day of 2027, in local time. */
export const day = (month: number, date: number) => new Date(2027, month - 1, date, 12).getTime()

export const measure = (
  measuredAt: number,
  angle?: number,
  fields: Partial<MeasurementFields> = {},
  picture?: NewPhoto,
) =>
  addMeasurement(
    { measuredAt, ...(angle !== undefined && { angle }), touchPoints: [], note: '', ...fields },
    picture,
  )

/** How many photos still have their picture on the device. */
export const storedPictures = async () =>
  (await db.photos.toArray()).filter((photo) => photo.bytes).length

/** Gives a Routine the mark of a Pancake routine. */
export const markAsPancake = (routineId: string) =>
  db.routines.update(routineId, { pancake: { rhythm: 5 } })

/** Says which stretch of the app an Exercise is. */
export const markAsStretch = (exerciseId: string, stretch: string) =>
  db.exercises.update(exerciseId, { stretch })
