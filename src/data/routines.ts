import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db.ts'
import { isLive } from './live.ts'
import { addRecord, changeRecord, type StoredRecord } from './records.ts'
import type { RoutineColour, RoutineIcon } from './routineLook.ts'

/** A single number is a range whose ends are equal. */
export interface Range {
  min: number
  max: number
}

/** Two Progression step ids, equal for a single step. Their order is the ladder's, not this one's. */
export interface StepRange {
  from: string
  to: string
}

export interface Prescription {
  id: string
  exerciseId: string
  sets: Range
  /** Reps or seconds, as the Exercise's Measure type says. */
  amount: Range
  /** In kg. */
  addedWeight?: Range
  /** Planned only, in seconds. */
  rest?: Range
  /** Planned only: four digits. */
  tempo?: string
  step?: StepRange
  /**
   * The Sets of weeks 2 and later, the first of these being week 2. `sets` is week 1. Read them with
   * `setsOfWeek`, which knows what a week means that is left out: `null`, or past the end.
   */
  laterSets?: (Range | null)[]
  /** The category of the Built-in plan that the Exercise was chosen for. */
  category?: string
  /** How strict the Progress hint is, or off. Left out means near the top. */
  progressHint?: 'nearTop' | 'everySet' | 'off'
  /** When the athlete last chose the planned step. */
  stepChosenAt?: number
  /** When the athlete last chose the planned Added weight. */
  addedWeightChosenAt?: number
}

export interface Routine extends StoredRecord {
  name: string
  icon: RoutineIcon
  colour: RoutineColour
  prescriptions: Prescription[]
  /** Archived: out of the choice lists, but kept. */
  archived?: boolean
}

export type RoutineFields = Pick<Routine, 'name' | 'icon' | 'colour' | 'prescriptions'>

/** The Routines that are not deleted, oldest first. `undefined` while loading. */
export function useRoutines(): Routine[] | undefined {
  return useLiveQuery(async () => {
    const all = await db.routines.toArray()
    return all.filter(isLive).sort((a, b) => a.createdAt - b.createdAt)
  })
}

/** `undefined` while loading, `null` when there is no such Routine. */
export function useRoutine(id: string): Routine | null | undefined {
  return useLiveQuery(async () => {
    const routine = await db.routines.get(id)
    return routine && isLive(routine) ? routine : null
  }, [id])
}

/** Every Routine there ever was, for the Sessions that were started from it. */
export function useRoutinesById(): Map<string, Routine> | undefined {
  return useLiveQuery(async () => {
    const all = await db.routines.toArray()
    return new Map(all.map((routine) => [routine.id, routine]))
  })
}

const sameAmount = (a: Range | undefined, b: Range | undefined) =>
  a?.min === b?.min && a?.max === b?.max

/** The same two steps, in either order: the ladder gives the order. */
const sameSteps = (a: StepRange | undefined, b: StepRange | undefined) =>
  (a?.from === b?.from && a?.to === b?.to) || (a?.from === b?.to && a?.to === b?.from)

/**
 * Stamps when the athlete chose each planned step and Added weight, by comparing with what was
 * stored. A Prescription that is new, or whose Exercise was swapped, chooses what is filled in.
 * Taking the planned weight away chooses to go without; without a planned step nothing is chosen.
 */
function stampChoices(prescriptions: Prescription[], stored: Prescription[]): Prescription[] {
  const now = Date.now()
  return prescriptions.map((given) => {
    // Whatever stamps it came with are not the athlete's choices about these values.
    const prescription = { ...given }
    delete prescription.stepChosenAt
    delete prescription.addedWeightChosenAt
    const before = stored.find(
      (each) => each.id === given.id && each.exerciseId === given.exerciseId,
    )
    const stepAt = before && sameSteps(before.step, given.step) ? before.stepChosenAt : now
    if (given.step && stepAt !== undefined) prescription.stepChosenAt = stepAt
    const weightKept = before
      ? sameAmount(before.addedWeight, given.addedWeight)
      : !given.addedWeight
    const weightAt = weightKept ? before?.addedWeightChosenAt : now
    if (weightAt !== undefined) prescription.addedWeightChosenAt = weightAt
    return prescription
  })
}

export function createRoutine(fields: RoutineFields): Promise<Routine> {
  return addRecord(db.routines, {
    ...fields,
    prescriptions: stampChoices(fields.prescriptions, []),
  })
}

export function updateRoutine(id: string, fields: RoutineFields): Promise<void> {
  return changeRecord(db.routines, id, ({ prescriptions }) => ({
    ...fields,
    prescriptions: stampChoices(fields.prescriptions, prescriptions),
  }))
}
