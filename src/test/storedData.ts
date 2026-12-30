import { db } from '../data/db.ts'
import type { Exercise } from '../data/exercises.ts'

/** Puts Exercises on the device as they are, also in states that no screen leads to at once. */
export const storeExercises = (exercises: Exercise[]) => db.exercises.bulkAdd(exercises)

/** The Exercises and Routines as they are stored. */
export const storedData = async () => ({
  exercises: await db.exercises.toArray(),
  routines: await db.routines.toArray(),
})
