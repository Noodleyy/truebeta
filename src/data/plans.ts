// The Plans and Cycles of an athlete, and the Sets that a Plan gives each week. Only the athlete's
// own choices are stored: what follows from the Sessions is worked out (ADR 0009).
import type { StoredRecord } from './records.ts'
import type { Prescription, Range } from './routines.ts'

/** Whether a Routine of a Plan is for skill or for hypertrophy. */
export type RoutineKind = 'skill' | 'hypertrophy'

interface PlanRoutine {
  routineId: string
  kind: RoutineKind
}

/**
 * After training a Routine of the kind `after`, one of the kind `before` is ready once this many full
 * days have passed: with 0, from the next day. A pair without a rule needs no rest.
 */
export interface RestRule {
  after: RoutineKind
  before: RoutineKind
  fullDays: number
}

export interface Plan extends StoredRecord {
  /** Which Built-in plan it came from. */
  builtIn: string
  name: string
  /** How many weeks a Cycle takes. The last one is the Deload week. */
  weeks: number
  /** In order. */
  routines: PlanRoutine[]
  restRules: RestRule[]
  /** Archived: out of the way on Home, but kept. */
  archived?: boolean
}

/** Its `id` tells a Session of a week that was chosen anew from one of the same week before. */
interface WeekChoice {
  id: string
  week: number
  /** When it was chosen. */
  at: number
}

/** It started when it was made: `createdAt`. */
export interface Cycle extends StoredRecord {
  planId: string
  /** The latest choice of a week. Starting a Cycle chooses week 1. */
  choice: WeekChoice
  /** When "go on with this week" was last answered. */
  wentOnAt?: number
  /** Left out while it runs. */
  ended?: 'stopped' | 'finished'
  /** When it was stopped. A later change of the record does not move it. */
  stoppedAt?: number
  adviceAnswered?: boolean
}

/** The parts of a Prescription that say how many Sets it has. */
export type PlannedSets = Pick<Prescription, 'sets' | 'laterSets'>

/** The last week of a Plan is its Deload week. */
export const isDeloadWeek = (week: number, weeks: number) => week === weeks

/** Left out means as in week 1, and 1 in the Deload week. */
export function setsOfWeek(prescription: PlannedSets, week: number, deload: boolean): Range {
  if (week === 1) return prescription.sets
  return prescription.laterSets?.[week - 2] ?? (deload ? { min: 1, max: 1 } : prescription.sets)
}

/**
 * The Prescription with other Sets in one week. A change of week 1 also reaches the later weeks that
 * are left out, and the weeks before a later week that is changed stay left out.
 */
export function withSetsOfWeek<T extends PlannedSets>(
  prescription: T,
  week: number,
  sets: Range,
): T {
  if (week === 1) return { ...prescription, sets }
  const laterSets = [...(prescription.laterSets ?? [])]
  while (laterSets.length < week - 2) laterSets.push(null)
  laterSets[week - 2] = sets
  return { ...prescription, laterSets }
}

/**
 * The Prescription with one more or one less Set in one week of `weeks`, never below 1. No other week
 * changes, also not one that is left out and followed week 1. A range of Sets moves as a whole.
 */
export function stepSetsOfWeek<T extends PlannedSets>(
  prescription: T,
  week: number,
  weeks: number,
  by: 1 | -1,
): T {
  const { min, max } = setsOfWeek(prescription, week, isDeloadWeek(week, weeks))
  const step = Math.max(by, 1 - min)
  if (step === 0) return prescription
  const sets = { min: min + step, max: max + step }
  if (week > 1) return withSetsOfWeek(prescription, week, sets)
  // Written out first. The Deload week does not follow week 1, so it can stay left out.
  const laterSets = Array.from({ length: weeks - 1 }, (_, index) => {
    const later = index + 2
    return (
      prescription.laterSets?.[index] ?? (isDeloadWeek(later, weeks) ? null : prescription.sets)
    )
  })
  return { ...prescription, sets, laterSets }
}
