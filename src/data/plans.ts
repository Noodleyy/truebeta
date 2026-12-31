// The Plans and Cycles of an athlete, and the Sets that a Plan gives each week. Only the athlete's
// own choices are stored: what follows from the Sessions is worked out (ADR 0009).
import type { StoredRecord } from './records.ts'
import type { Prescription, Range } from './routines.ts'

/** Whether a Routine of a Plan is a skill workout or a hypertrophy workout. */
type WorkoutKind = 'skill' | 'hypertrophy'

interface PlanRoutine {
  routineId: string
  kind: WorkoutKind
}

/**
 * After a workout of the kind `after`, one of the kind `before` is ready once this many full days
 * have passed: with 0, from the next day. A pair without a rule needs no rest.
 */
interface RestRule {
  after: WorkoutKind
  before: WorkoutKind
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
  adviceAnswered?: boolean
}

/** Left out means as in week 1, and 1 in the Deload week. */
export function setsOfWeek(prescription: Prescription, week: number, deload: boolean): Range {
  if (week === 1) return prescription.sets
  return prescription.laterSets?.[week - 2] ?? (deload ? { min: 1, max: 1 } : prescription.sets)
}

/**
 * The Prescription with other Sets in one week. A change of week 1 also reaches the later weeks that
 * are left out. A later week that is stored writes out the weeks before it, as in week 1.
 */
export function withSetsOfWeek(
  prescription: Prescription,
  week: number,
  sets: Range,
): Prescription {
  if (week === 1) return { ...prescription, sets }
  const laterSets = [...(prescription.laterSets ?? [])]
  while (laterSets.length < week - 2) laterSets.push(prescription.sets)
  laterSets[week - 2] = sets
  return { ...prescription, laterSets }
}
