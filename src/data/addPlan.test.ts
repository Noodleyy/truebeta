import { afterEach, describe, expect, it, vi } from 'vitest'
import { addBuiltInPlan, type CategoryChoice } from './addPlan.ts'
import { builtInPlans, type BuiltInPlan } from './builtInPlans.ts'
import { db } from './db.ts'
import type { Exercise } from './exercises.ts'
import type { Plan } from './plans.ts'
import type { Routine } from './routines.ts'
import { StorageFullError } from './storage.ts'

const [hypertrophy, skill] = builtInPlans as [BuiltInPlan, BuiltInPlan]

/** Every category's first Exercise on its first step, with others on top. */
const choices = (others: Record<string, CategoryChoice> = {}) => ({
  ...Object.fromEntries(
    hypertrophy.categories.map(({ id, exercises: [first] }): [string, CategoryChoice] => [
      id,
      {
        exercise: { name: first!.name },
        ...(first!.startStep && { step: first!.startStep }),
      },
    ]),
  ),
  ...others,
})

const stamp = { createdAt: 1, updatedAt: 1, deletedAt: null }

const own = (id: string, name: string, fields: Partial<Exercise> = {}): Exercise => ({
  ...stamp,
  id,
  name,
  measureType: 'reps',
  ...fields,
})

const ladder = (...names: string[]) => names.map((name) => ({ id: name, name }))

const add = (builtIn = hypertrophy, chosen = choices(), start = true) =>
  addBuiltInPlan(builtIn, chosen, { start })

/** The Routines of a Plan, in its order. */
async function routinesOf(plan: Plan): Promise<Routine[]> {
  const routines = await db.routines.bulkGet(plan.routines.map((each) => each.routineId))
  return routines as Routine[]
}

/** The Prescriptions of a category, in every Routine of the Plan, with their Exercise. */
async function filledWith(plan: Plan, category: string) {
  const prescriptions = (await routinesOf(plan))
    .flatMap((routine) => routine.prescriptions)
    .filter((each) => each.category === category)
  return Promise.all(
    prescriptions.map(async (prescription) => {
      const exercise = (await db.exercises.get(prescription.exerciseId))!
      const step = exercise.ladder?.find((each) => each.id === prescription.step?.from)
      return { prescription, exercise, step: step?.name }
    }),
  )
}

const tables = () => [db.exercises, db.routines, db.sessions, db.plans, db.cycles]

afterEach(async () => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  await Promise.all(tables().map((table) => table.clear()))
})

describe('Adding a Built-in plan', () => {
  it('gives the athlete a Plan with Routines and Exercises of their own', async () => {
    const plan = await add()

    expect(await db.plans.toArray()).toEqual([plan])
    expect(plan).toMatchObject({
      builtIn: 'front-lever-hypertrophy',
      name: 'Front lever hypertrophy',
      weeks: 6,
      restRules: hypertrophy.restRules,
    })
    expect(plan.routines.map((each) => each.kind)).toEqual([
      'skill',
      'hypertrophy',
      'skill',
      'hypertrophy',
    ])
    const routines = await routinesOf(plan)
    expect(routines.map((each) => each.name)).toEqual([
      'Skill 1',
      'Hypertrophy 1',
      'Skill 2',
      'Hypertrophy 2',
    ])
    // Oldest first is the order of the Plan.
    expect(routines.map((each) => each.createdAt)).toEqual(
      routines.map((each) => each.createdAt).sort((a, b) => a - b),
    )
    expect(new Set(routines.map((each) => each.createdAt)).size).toBe(4)
    expect((await db.exercises.toArray()).map((each) => each.name).sort()).toEqual([
      'Bodyweight row',
      'Front lever hold',
      'Front lever lean',
      'Front lever pull',
      'Front lever row',
      'Pull-up',
    ])
  })

  it('writes the planned dose into each Prescription', async () => {
    const plan = await add()

    const [first] = await filledWith(plan, 'vertical-pull')
    expect(first!.prescription).toMatchObject({
      sets: { min: 2, max: 2 },
      laterSets: [3, 3, 4, 4, 1].map((count) => ({ min: count, max: count })),
      amount: { min: 8, max: 12 },
      rest: { min: 120, max: 300 },
    })
    expect(first!.prescription).not.toHaveProperty('progressHint')
    expect(first!.prescription).not.toHaveProperty('addedWeight')
    expect(first!.prescription).not.toHaveProperty('step')
    expect(first!.prescription).not.toHaveProperty('stepChosenAt')
  })

  it('keeps the choice for the Progress hint of a Routine', async () => {
    const plan = await add(skill)

    const hints = (await routinesOf(plan)).map((routine) => routine.prescriptions[0]!.progressHint)
    expect(hints).toEqual([undefined, undefined, undefined, 'everySet'])
  })

  it('fills every Routine of a category with one choice, its step just chosen', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 0, 5) })

    const plan = await add(
      hypertrophy,
      choices({
        'unsupported-static': { exercise: { name: 'Front lever hold' }, step: 'Straddle' },
      }),
    )

    const filled = await filledWith(plan, 'unsupported-static')
    expect(filled.map((each) => each.step)).toEqual(['Straddle', 'Straddle'])
    expect(new Set(filled.map((each) => each.exercise.id)).size).toBe(1)
    for (const { prescription } of filled) {
      expect(prescription.step!.to).toBe(prescription.step!.from)
      expect(prescription.stepChosenAt).toBe(Date.now())
    }
    const { exercise } = filled[0]!
    expect(exercise.noAddedWeight).toBe(true)
    expect(exercise.ladder!.map((step) => step.name)).toEqual([
      'Scapula hold',
      'Tuck',
      'Advanced tuck',
      'One leg',
      'Straddle',
      'Full',
    ])
  })

  it('makes one Exercise of one that fills two categories, each with its own step', async () => {
    const plan = await add(
      hypertrophy,
      choices({ 'horizontal-pull': { exercise: { name: 'Front lever row' }, step: 'Full' } }),
    )

    const [bent] = await filledWith(plan, 'bent-arm-dynamic')
    const [pull] = await filledWith(plan, 'horizontal-pull')
    expect(pull!.exercise.id).toBe(bent!.exercise.id)
    expect([bent!.step, pull!.step]).toEqual(['Tuck', 'Full'])
  })

  it('gives the skill Routines one Routine colour and the hypertrophy Routines another', async () => {
    const used = (colour: Routine['colour'], name: string): Routine => ({
      ...stamp,
      id: name,
      name,
      icon: 'strength',
      colour,
      prescriptions: [],
    })
    await db.routines.bulkAdd([used(1, 'a'), used(3, 'b')])

    const plan = await add()

    const looks = (await routinesOf(plan)).map(({ icon, colour }) => [icon, colour])
    expect(looks).toEqual([
      ['power', 2],
      ['strength', 4],
      ['power', 2],
      ['strength', 4],
    ])
  })

  it('starts the Cycle in week 1 when asked to', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 0, 5) })

    const plan = await add()

    const [cycle, ...others] = await db.cycles.toArray()
    expect(others).toEqual([])
    expect(cycle).toMatchObject({ planId: plan.id, choice: { week: 1, at: Date.now() } })
    expect(cycle!.choice.id).toBeTruthy()
    expect(cycle).not.toHaveProperty('ended')
  })

  it('adds the Plan without a Cycle otherwise', async () => {
    await add(hypertrophy, choices(), false)

    expect(await db.plans.count()).toBe(1)
    expect(await db.cycles.count()).toBe(0)
  })
})

describe('An Exercise that the athlete already has', () => {
  it('is used as it is', async () => {
    const pullUp = own('mine', ' pull-UP ')
    await db.exercises.add(pullUp)

    const plan = await add()

    const filled = await filledWith(plan, 'vertical-pull')
    expect(filled.map((each) => each.exercise)).toEqual([pullUp, pullUp])
  })

  it('comes back from Archived, and only the planned step it lacks is added', async () => {
    await db.exercises.add(
      own('mine', 'Front lever hold', {
        measureType: 'seconds',
        archived: true,
        ladder: ladder('Tuck', 'Full'),
      }),
    )

    const plan = await add(
      hypertrophy,
      choices({
        'unsupported-static': { exercise: { name: 'Front lever hold' }, step: 'Straddle' },
      }),
    )

    const exercise = (await db.exercises.get('mine'))!
    expect(exercise.archived).toBe(false)
    expect(exercise.ladder!.map((step) => step.name)).toEqual(['Tuck', 'Straddle', 'Full'])
    expect(exercise).not.toHaveProperty('noAddedWeight')
    const [filled] = await filledWith(plan, 'unsupported-static')
    expect(filled).toMatchObject({ exercise: { id: 'mine' }, step: 'Straddle' })
  })

  it('takes a step of their own ladder that the plan does not have', async () => {
    const hold = own('mine', 'Front lever hold', {
      measureType: 'seconds',
      ladder: ladder('Banded', 'Tuck'),
    })
    await db.exercises.add(hold)

    const plan = await add(
      hypertrophy,
      choices({ 'unsupported-static': { exercise: { name: 'Front lever hold' }, step: 'Banded' } }),
    )

    expect(await db.exercises.get('mine')).toEqual(hold)
    const [filled] = await filledWith(plan, 'unsupported-static')
    expect(filled!.step).toBe('Banded')
  })

  it('can be any of theirs, picked by itself', async () => {
    const dips = own('b', 'Dips', { createdAt: 2, ladder: ladder('Bench', 'Bars') })
    // Of the same name, and the one that matching by name would take.
    const older = own('a', 'Dips')
    await db.exercises.bulkAdd([older, dips])

    const plan = await add(
      hypertrophy,
      choices({ 'vertical-pull': { exercise: { id: 'b' }, step: 'Bars' } }),
    )

    const [filled] = await filledWith(plan, 'vertical-pull')
    expect(filled).toMatchObject({ exercise: dips, step: 'Bars' })
  })

  it('is not taken for a category that counts something else', async () => {
    await db.exercises.add(own('mine', 'Dead hang', { measureType: 'seconds' }))

    await expect(
      add(hypertrophy, choices({ 'vertical-pull': { exercise: { id: 'mine' } } })),
    ).rejects.toThrow()

    expect(await db.routines.count()).toBe(0)
  })

  it('gets the whole ladder of the plan when it has none', async () => {
    await db.exercises.add(own('mine', 'Bodyweight row'))

    const plan = await add()

    const [filled] = await filledWith(plan, 'horizontal-pull')
    expect(filled!.exercise.ladder!.map((step) => step.name)).toEqual([
      'Incline',
      'Horizontal',
      'Feet raised',
    ])
    expect(filled!.step).toBe('Incline')
  })
})

describe('Adding a Built-in plan a second time', () => {
  const names = async (plan: Plan) => (await routinesOf(plan)).map((each) => each.name)

  it('gives its Routines and the Plan the first free number', async () => {
    const first = await add()
    const second = await add()
    const third = await add()

    expect([second.name, third.name]).toEqual([
      'Front lever hypertrophy (2)',
      'Front lever hypertrophy (3)',
    ])
    expect(await names(second)).toEqual([
      'Skill 1 (2)',
      'Hypertrophy 1 (2)',
      'Skill 2 (2)',
      'Hypertrophy 2 (2)',
    ])
    expect(await db.exercises.count()).toBe(6)

    // An Archived Plan holds on to its number, a deleted one does not.
    await db.plans.update(first.id, { archived: true })
    await db.plans.update(second.id, { deletedAt: 1 })
    expect((await add()).name).toBe('Front lever hypertrophy (2)')
  })

  it('gives no number beside another plan with the same Routine names', async () => {
    await add()

    const other = await add(skill)

    expect(other.name).toBe('Front lever skill')
    expect(await names(other)).toEqual(['Skill 1', 'Skill 2', 'Skill 3', 'Hypertrophy 1'])
  })
})

describe('A device that is full', () => {
  it('stores nothing at all', async () => {
    const hold = own('mine', 'Front lever hold', { measureType: 'seconds', archived: true })
    await db.exercises.add(hold)
    // eslint-disable-next-line @typescript-eslint/unbound-method -- applied to its store below
    const addToStore = IDBObjectStore.prototype.add
    vi.spyOn(IDBObjectStore.prototype, 'add').mockImplementation(function (
      this: IDBObjectStore,
      ...args
    ) {
      // Everything fits but the Cycle, which comes last.
      if (this.name === 'cycles') throw new DOMException('Full', 'QuotaExceededError')
      return addToStore.apply(this, args)
    })

    await expect(add()).rejects.toThrow(StorageFullError)

    expect(await db.exercises.toArray()).toEqual([hold])
    expect(await db.routines.count()).toBe(0)
    expect(await db.plans.count()).toBe(0)
  })
})
