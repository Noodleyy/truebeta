// What Home and the page of a Built-in plan offer before it is added: which plans the athlete does
// not have, and what each category can be filled with.
import { useLiveQuery } from 'dexie-react-hooks'
import type { CategoryChoice } from './addPlan.ts'
import { comparable, findOwn, readStored, withPlanned, type Stored } from './addShared.ts'
import { builtInPlans, type BuiltInPlan, type Category, type PlanExercise } from './builtInPlans.ts'
import { isPlanThere, runningCycle, type CycleRecords } from './cycleRules.ts'
import { readCycleRecords } from './cycles.ts'
import { db } from './db.ts'
import type { Exercise } from './exercises.ts'
import { lastStepOf } from './lastTime.ts'
import { isLive } from './live.ts'
import type { Plan } from './plans.ts'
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

export function categoryOptions(category: Category, stored: Stored): CategoryOptions {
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
  return { offered, others }
}

/** The athlete has a Plan from it. An Archived one does not count. */
const plansFrom = (builtInId: string, plans: Plan[], routines: Routine[]) =>
  plans.filter(
    (plan) => plan.builtIn === builtInId && !plan.archived && isPlanThere(plan, routines),
  )

/** The Built-in plans that the athlete does not have. `undefined` while loading. */
export function usePlansToOffer(): BuiltInPlan[] | undefined {
  return useLiveQuery(async () => {
    const plans = await db.plans.toArray()
    const routines = await db.routines.toArray()
    return builtInPlans.filter((each) => plansFrom(each.id, plans, routines).length === 0)
  })
}

/** The Plan that the athlete has already: one with a running Cycle, otherwise the latest one. */
function ownPlan(builtInId: string, plans: Plan[], records: CycleRecords) {
  const theirs = plansFrom(builtInId, plans, records.routines).sort(
    (a, b) => b.createdAt - a.createdAt,
  )
  const running = theirs.find((plan) => runningCycle(plan, records))
  const plan = running ?? theirs[0]
  if (!plan) return undefined
  return { id: plan.id, weeks: plan.weeks, week: runningCycle(plan, records)?.week }
}

export interface OfferedPlan {
  /** By the id of the category. */
  categories: Record<string, CategoryOptions>
  /** `undefined` when the athlete does not have the plan. Its `week` is that of a running Cycle. */
  own: { id: string; weeks: number; week: number | undefined } | undefined
  /** Whether adding it starts a Cycle: not while another Plan has a running one. */
  starts: boolean
}

/** What the page of a Built-in plan shows beside its text. `undefined` while loading. */
export function useOfferedPlan(builtIn: BuiltInPlan): OfferedPlan | undefined {
  return useLiveQuery(async () => {
    const stored = await readStored()
    const plans = await db.plans.toArray()
    const records = await readCycleRecords()
    return {
      categories: Object.fromEntries(
        builtIn.categories.map((each) => [each.id, categoryOptions(each, stored)]),
      ),
      own: ownPlan(builtIn.id, plans, records),
      starts: !plans.some((plan) => !plan.archived && runningCycle(plan, records)),
    }
  }, [builtIn])
}
