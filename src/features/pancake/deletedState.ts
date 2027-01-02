import type { DeletedMeasurement } from '../../data/measurements.ts'

/** For the navigation to the Pancake page, which says it. */
export const deletedState = (deletedMeasurement: DeletedMeasurement) => ({ deletedMeasurement })

export const deletedIn = (state: unknown) =>
  (state as Partial<ReturnType<typeof deletedState>> | null)?.deletedMeasurement
