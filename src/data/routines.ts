import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db.ts'
import type { Exercise } from './exercises.ts'
import { stepEnds } from './ladder.ts'
import { isLive } from './live.ts'
import { stepSetsOfWeek } from './plans.ts'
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
  /** The seconds of tensing and of relaxing, from 1 to 60, in the place of a tempo: never both. */
  tensing?: { tense: number; relax: number }
  step?: StepRange
  /**
   * The Sets of weeks 2 and later, the first of these being week 2. `sets` is week 1. Read them with
   * `setsOfWeek`, which knows what a week means that is left out: `null`, or past the end.
   */
  laterSets?: (Range | null)[]
  /** The category of the Built-in plan that the Exercise was chosen for. */
  category?: string
  /**
   * How strict the Progress hint is, or off. Left out means near the top. Deeper first is only for a
   * Pancake routine.
   */
  progressHint?: 'nearTop' | 'everySet' | 'off' | 'deeperFirst'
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
  /** The mark of a Pancake routine. Left out for every other Routine. */
  pancake?: PancakeMark
}

/** One of the four Pancake levels. */
type PancakeLevel = 1 | 2 | 3 | 4

interface PancakeMark {
  /** About once every so many days; `null` is no Rhythm. */
  rhythm: 3 | 4 | 5 | 6 | 7 | null
  /**
   * The suggestion the athlete put away: the level it was for, and the date of the measurement it
   * was about. Left out without one.
   */
  putAway?: { level: PancakeLevel; measuredAt: number }
}

/**
 * The Routine that is on the Pancake page: of those with the mark the one made last, and one that is
 * not Archived before an Archived one. Any others are ordinary Routines.
 */
export function pancakeRoutine(routines: Routine[]): Routine | undefined {
  return routines
    .filter((routine) => isLive(routine) && routine.pancake)
    .sort(
      (a, b) =>
        Number(a.archived ?? false) - Number(b.archived ?? false) || b.createdAt - a.createdAt,
    )[0]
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

/**
 * Stamps when the athlete chose each planned step and Added weight, by comparing with what was
 * stored what a Session would start on: the easier step and the lower weight. A Prescription that is
 * new, or whose Exercise was swapped, chooses what is filled in. Taking the planned weight away
 * chooses to go without; without a planned step nothing is chosen.
 */
function stampChoices(
  prescriptions: Prescription[],
  stored: Prescription[],
  exercises: (Exercise | undefined)[],
): Prescription[] {
  const now = Date.now()
  return prescriptions.map((given, index) => {
    // Whatever stamps it came with are not the athlete's choices about these values.
    const prescription = { ...given }
    delete prescription.stepChosenAt
    delete prescription.addedWeightChosenAt
    const before = stored.find(
      (each) => each.id === given.id && each.exerciseId === given.exerciseId,
    )
    // On the ladder as it is now, so that a step that was removed or moved is no change.
    const startStep = ({ step }: Prescription) => stepEnds(exercises[index]?.ladder, step)[0]?.id
    const stepKept = before && startStep(before) === startStep(given)
    const stepAt = stepKept ? before.stepChosenAt : now
    if (given.step && stepAt !== undefined) prescription.stepChosenAt = stepAt
    const weightKept = before
      ? before.addedWeight?.min === given.addedWeight?.min
      : !given.addedWeight
    const weightAt = weightKept ? before?.addedWeightChosenAt : now
    if (weightAt !== undefined) prescription.addedWeightChosenAt = weightAt
    return prescription
  })
}

const exercisesOf = ({ prescriptions }: RoutineFields) =>
  db.exercises.bulkGet(prescriptions.map((each) => each.exerciseId))

export async function createRoutine(fields: RoutineFields): Promise<Routine> {
  const prescriptions = stampChoices(fields.prescriptions, [], await exercisesOf(fields))
  return addRecord(db.routines, { ...fields, prescriptions })
}

export async function updateRoutine(id: string, fields: RoutineFields): Promise<void> {
  const exercises = await exercisesOf(fields)
  await changeRecord(db.routines, id, ({ prescriptions }) => ({
    ...fields,
    prescriptions: stampChoices(fields.prescriptions, prescriptions, exercises),
  }))
}

/** One more or one less Set in one week, stored at once. See `stepSetsOfWeek`. */
export function changeSetsOfWeek(
  routineId: string,
  prescriptionId: string,
  week: number,
  weeks: number,
  by: 1 | -1,
): Promise<void> {
  return changeRecord(db.routines, routineId, ({ prescriptions }) => ({
    prescriptions: prescriptions.map((each) =>
      each.id === prescriptionId ? stepSetsOfWeek(each, week, weeks, by) : each,
    ),
  }))
}
