// What Home and the page of a Built-in plan offer before it is added: which plans the athlete does
// not have, and what each category can be filled with.
import { useLiveQuery } from 'dexie-react-hooks'
import type { CategoryChoice } from './addPlan.ts'
import { comparable, findOwn, readStored, withPlanned, type Stored } from './addShared.ts'
import { builtInPlans, type BuiltInPlan, type Category, type PlanExercise } from './builtInPlans.ts'
import { isPlanThere, planFrom, planRoutines, runningCycle } from './cycleRules.ts'
import { readCycleRecords } from './cycles.ts'
import { db } from './db.ts'
import type { Exercise } from './exercises.ts'
import { lastStepOf } from './lastTime.ts'
import { isLive } from './live.ts'
import type { Routine } from './routines.ts'

/** An Exercise that a category can be filled with. */
export interface ExerciseOption {
  /** What `addBuiltInPlan` takes. */
  exercise: CategoryChoice['exercise']
  /** Tells the options of a category apart. */
  key: string
  name: string
  /** The athlete has it. */
  own: boolean
  comesBack: boolean
  /** What the plan says it is done on. */
  note: string | undefined
  /** The names of the steps to pick from, easiest first. */
  steps: string[]
  /** The step that is chosen at first. */
  step: string | undefined
}

export interface CategoryOptions {
  /** Those of the plan, in its order. The first is chosen at first. */
  offered: ExerciseOption[]
  /** The athlete's other Exercises of the right Measure type, without Archived ones. */
  others: ExerciseOption[]
  /** What is chosen at first instead, from what the athlete does in a Plan. */
  filled?: { key: string; step: string | undefined }
}

/** The ladder of theirs, with the step that the plan starts on if it lacks it. */
function stepsOf(own: Exercise | undefined, offered: PlanExercise | undefined): string[] {
  const planLadder = (offered?.ladder ?? []).map((name) => ({ id: name, name }))
  if (!own?.ladder?.length) return planLadder.map((step) => step.name)
  const start = new Set(offered?.startStep ? [offered.startStep] : [])
  return withPlanned(own.ladder, planLadder, start).ladder.map((step) => step.name)
}

function option(
  own: Exercise | undefined,
  offered: PlanExercise | undefined,
  category: Category,
  { sessions }: Stored,
): ExerciseOption {
  const name = (own ?? offered)!.name
  const steps = stepsOf(own, offered)
  const lastId = own && lastStepOf(sessions, own.id, category.amount)
  const last = lastId && own?.ladder?.find((step) => step.id === lastId)?.name
  const start = steps.find((step) => comparable(step) === comparable(offered?.startStep ?? ''))
  return {
    exercise: own ? { id: own.id } : { name },
    key: own?.id ?? name,
    name,
    own: !!own,
    comesBack: !!own?.archived,
    note: offered?.note,
    steps,
    step: last || start,
  }
}

/**
 * The Exercise of the first Prescription of `routines` that was chosen for the category and still has
 * its Measure type, with the step of its last time, otherwise its planned step.
 */
function doneNow(category: Category, routines: Routine[], { exercises, sessions }: Stored) {
  const { measureType } = category.exercises[0]!
  for (const prescription of routines.flatMap((routine) => routine.prescriptions)) {
    if (prescription.category !== category.id) continue
    const exercise = exercises.find((each) => each.id === prescription.exerciseId)
    if (!exercise || !isLive(exercise) || exercise.measureType !== measureType) continue
    const stepId = lastStepOf(sessions, exercise.id, prescription.amount) ?? prescription.step?.from
    return { exercise, step: exercise.ladder?.find((each) => each.id === stepId)?.name }
  }
  return undefined
}

/** `from` are the Routines of the Plan that the advice is about. */
export function categoryOptions(
  category: Category,
  stored: Stored,
  from: Routine[] = [],
): CategoryOptions {
  const offered = category.exercises.map((each) =>
    option(findOwn(each, stored), each, category, stored),
  )
  // Every Exercise of a category counts the same.
  const { measureType } = category.exercises[0]!
  const taken = new Set(offered.map((each) => each.key))
  const others = stored.exercises
    .filter(
      (each) =>
        isLive(each) && !each.archived && each.measureType === measureType && !taken.has(each.id),
    )
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((each) => option(each, undefined, category, stored))
  const now = doneNow(category, from, stored)
  if (!now) return { offered, others }
  let chosen = [...offered, ...others].find((each) => each.key === now.exercise.id)
  // An Archived one is not among the others, but it is what they do.
  if (!chosen) {
    chosen = option(now.exercise, undefined, category, stored)
    others.push(chosen)
  }
  return { offered, others, filled: { key: chosen.key, step: now.step ?? chosen.step } }
}

/** The Built-in plans that the athlete does not have. `undefined` while loading. */
export function usePlansToOffer(): BuiltInPlan[] | undefined {
  return useLiveQuery(async () => {
    const plans = await db.plans.toArray()
    const routines = await db.routines.toArray()
    return builtInPlans.filter(
      (builtIn) =>
        !plans.some(
          (plan) => plan.builtIn === builtIn.id && !plan.archived && isPlanThere(plan, routines),
        ),
    )
  })
}

export interface OfferedPlan {
  /** By the id of the category. */
  categories: Record<string, CategoryOptions>
  /** `undefined` when the athlete does not have the plan. Its `week` is that of a running Cycle. */
  own: { id: string; weeks: number; week: number | undefined } | undefined
  /** Whether adding it starts a Cycle: not while another Plan has a running one. */
  starts: boolean
  /** Filled in with what the athlete does in a Plan. */
  filled: boolean
}

/**
 * What the page of a Built-in plan shows beside its text. `fromPlanId` is the Plan whose advice led
 * there. `undefined` while loading.
 */
export function useOfferedPlan(builtIn: BuiltInPlan, fromPlanId?: string): OfferedPlan | undefined {
  return useLiveQuery(async () => {
    const stored = await readStored()
    const plans = await db.plans.toArray()
    const records = await readCycleRecords()
    const from = plans.find((plan) => plan.id === fromPlanId && isLive(plan))
    const theirs = planFrom(builtIn.id, plans, records)
    return {
      categories: Object.fromEntries(
        builtIn.categories.map((each) => [
          each.id,
          categoryOptions(each, stored, from && planRoutines(from, records.routines)),
        ]),
      ),
      filled: !!from,
      own: theirs && {
        id: theirs.plan.id,
        weeks: theirs.plan.weeks,
        week: theirs.running?.week,
      },
      starts: !plans.some((plan) => !plan.archived && runningCycle(plan, records)),
    }
  }, [builtIn, fromPlanId])
}
