// Adding a Built-in plan: the athlete gets a Plan with Routines of their own. Exercises and ladders
// follow the rules of a Shared Routine. A number behind a name is counted among the Plans from the
// same Built-in plan, not among the Routine names.
import {
  comparable,
  findOwn,
  freeName,
  planAdding,
  readStored,
  storeExercises,
  type Stored,
} from './addShared.ts'
import type { BuiltInPlan, PlanExercise } from './builtInPlans.ts'
import { answerAdviceWhere } from './cycles.ts'
import { db } from './db.ts'
import type { Exercise } from './exercises.ts'
import { isLive } from './live.ts'
import type { Cycle, Plan, RoutineKind } from './plans.ts'
import { newRecord } from './records.ts'
import { coloursByUse, type RoutineColour } from './routineLook.ts'
import type { Prescription, Range, Routine } from './routines.ts'
import type { SharedExercise } from './shareLink.ts'
import { write } from './storage.ts'

/** What the athlete chose for one category. */
export interface CategoryChoice {
  /** One that the plan offers there, by name, or any Exercise of the athlete's own, by id. */
  exercise: { name: string } | { id: string }
  /** The name of the step to start on: of the plan's ladder or the athlete's. */
  step?: string
}

/** One Exercise of the new Routines, which more than one category can ask for. */
interface Chosen {
  offered: PlanExercise | undefined
  own: Exercise | undefined
  steps: string[]
}

const isNamed = (name: string) => (other: string) => comparable(other) === comparable(name)

/** Which Exercise each category gets, under an id of its own, and its step. */
function choose(builtIn: BuiltInPlan, choices: Record<string, CategoryChoice>, stored: Stored) {
  const exercises = new Map<string, Chosen>()
  const categories = new Map<string, { exerciseId: string; step: string | undefined }>()

  for (const category of builtIn.categories) {
    const { exercise, step } = choices[category.id]!
    // Every Exercise of a category counts the same.
    const measureType = category.exercises[0]!.measureType
    const picked =
      'id' in exercise
        ? stored.exercises.find(
            (each) => isLive(each) && each.id === exercise.id && each.measureType === measureType,
          )
        : undefined
    const name = 'id' in exercise ? picked?.name : exercise.name
    const offered = name ? category.exercises.find((each) => isNamed(name)(each.name)) : undefined
    const own = picked ?? (offered && findOwn(offered, stored))
    const id = own?.id ?? offered?.name
    if (!id) throw new Error(`No Exercise for ${category.name}`)

    const before = exercises.get(id)
    exercises.set(id, {
      offered: before?.offered ?? offered,
      own,
      steps: [...(before?.steps ?? []), ...(step ? [step] : [])],
    })
    categories.set(category.id, { exerciseId: id, step })
  }
  return { exercises, categories }
}

/** As a Shared Routine would hold it. A step's id is made of its name. */
const stepId = (exerciseId: string, name: string) => `${exerciseId}/${comparable(name)}`

function asShared(id: string, { offered, own, steps }: Chosen): SharedExercise {
  const { name, measureType, noAddedWeight } = (offered ?? own)!
  const ladder = [...(offered?.ladder ?? own?.ladder?.map((step) => step.name) ?? [])]
  for (const step of steps) {
    if (ladder.some(isNamed(step))) continue
    // A step of their own, which the plan's ladder does not have.
    if (!own?.ladder?.some((each) => isNamed(step)(each.name))) {
      throw new Error(`No step ${step} of ${name}`)
    }
    ladder.push(step)
  }
  return {
    id,
    name,
    measureType,
    ...(noAddedWeight && { noAddedWeight }),
    ...(ladder.length > 0 && {
      ladder: ladder.map((step) => ({ id: stepId(id, step), name: step })),
    }),
  }
}

const exactly = (count: number): Range => ({ min: count, max: count })

/** The Prescriptions of every Routine, one after another, before their Exercises are matched. */
function prescribe(
  builtIn: BuiltInPlan,
  categories: ReturnType<typeof choose>['categories'],
  now: number,
): Prescription[] {
  return builtIn.routines.flatMap(({ prescriptions, rest, progressHint }) =>
    prescriptions.map(({ category, sets: [first, ...later] }): Prescription => {
      const { exerciseId, step } = categories.get(category)!
      const id = step && stepId(exerciseId, step)
      return {
        id: '',
        exerciseId,
        category,
        sets: exactly(first!),
        laterSets: later.map(exactly),
        amount: builtIn.categories.find((each) => each.id === category)!.amount,
        rest,
        ...(progressHint && { progressHint }),
        // Just chosen, so that it goes before last time.
        ...(id && { step: { from: id, to: id }, stepChosenAt: now }),
      }
    }),
  )
}

/** One Routine colour for each kind: those used least now. */
function coloursOfKinds(builtIn: BuiltInPlan, routines: Routine[]) {
  const colours = coloursByUse(routines.filter(isLive))
  const kinds = [...new Set(builtIn.routines.map((each) => each.kind))]
  return new Map<RoutineKind, RoutineColour>(kinds.map((kind, at) => [kind, colours[at]!]))
}

/**
 * `choices` has one for every category of the plan, by its id. With `start` the Cycle starts in week
 * 1. All of it is stored, or nothing. Gives the Plan that was made.
 */
export function addBuiltInPlan(
  builtIn: BuiltInPlan,
  choices: Record<string, CategoryChoice>,
  { start }: { start: boolean },
): Promise<Plan> {
  const tables = [db.exercises, db.routines, db.sessions, db.plans, db.cycles]
  return write(() =>
    db.transaction('rw', tables, async () => {
      const now = Date.now()
      // Adding the advised plan answers the advice, whether it starts or not.
      await answerAdviceWhere((advice) => advice.other.id === builtIn.id)
      const stored = await readStored()
      const samePlans = (await db.plans.toArray()).filter((each) => each.builtIn === builtIn.id)
      const name = freeName(builtIn.name, samePlans)
      // The Routines get the number of the Plan.
      const number = name.slice(builtIn.name.length)

      const { exercises, categories } = choose(builtIn, choices, stored)
      const adding = planAdding(
        {
          name,
          exercises: [...exercises].map(([id, chosen]) => asShared(id, chosen)),
          prescriptions: prescribe(builtIn, categories, now),
        },
        stored,
        new Map([...exercises].flatMap(([id, { own }]) => (own ? [[id, own]] : []))),
      )
      await storeExercises(adding)

      const colours = coloursOfKinds(builtIn, stored.routines)
      let taken = 0
      const routines = builtIn.routines.map((planned, at) => {
        const prescriptions = adding.prescriptions.slice(
          taken,
          taken + planned.prescriptions.length,
        )
        taken += planned.prescriptions.length
        const { icon, kind } = planned
        const fields = {
          name: `${planned.name}${number}`,
          icon,
          colour: colours.get(kind)!,
          prescriptions,
        }
        // A millisecond apart: Routines are listed oldest first.
        return { kind, routine: newRecord<Routine>(fields, now + at) }
      })
      await db.routines.bulkAdd(routines.map(({ routine }) => routine))

      const plan = newRecord<Plan>(
        {
          builtIn: builtIn.id,
          name,
          weeks: builtIn.weeks,
          routines: routines.map(({ kind, routine }) => ({ routineId: routine.id, kind })),
          restRules: builtIn.restRules,
        },
        now,
      )
      await db.plans.add(plan)
      if (start) {
        const choice = { id: crypto.randomUUID(), week: 1, at: now }
        await db.cycles.add(newRecord<Cycle>({ planId: plan.id, choice }, now))
      }
      return plan
    }),
  )
}
