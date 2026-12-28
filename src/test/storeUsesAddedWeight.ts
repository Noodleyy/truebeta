import { db } from '../data/db.ts'
import { setUsesAddedWeight } from '../data/exercises.ts'

/** Stores what the switch in the Prescription sheet stores, for the only Exercise there is. */
export async function storeUsesAddedWeight(uses: boolean) {
  const [exercise] = await db.exercises.toArray()
  await setUsesAddedWeight(exercise!.id, uses)
}
