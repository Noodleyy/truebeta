import { describe, expect, it } from 'vitest'
import { builtInPlans } from './builtInPlans.ts'

describe.each(builtInPlans)('The Built-in plan $name', (plan) => {
  const prescriptions = plan.routines.flatMap((routine) => routine.prescriptions)

  it('has Sets for every week, and 1 everywhere in the Deload week', () => {
    for (const { sets } of prescriptions) {
      expect(sets).toHaveLength(plan.weeks)
      expect(sets.at(-1)).toBe(1)
      expect(sets.every((count) => Number.isInteger(count) && count > 0)).toBe(true)
    }
  })

  it('has every category that a Routine asks for, each in use', () => {
    expect(new Set(prescriptions.map((each) => each.category))).toEqual(
      new Set(plan.categories.map((category) => category.id)),
    )
    for (const { prescriptions } of plan.routines) {
      const inRoutine = prescriptions.map((each) => each.category)
      expect(new Set(inRoutine).size).toBe(inRoutine.length)
    }
  })

  it('has a first Exercise and step for every category, and one Measure type in it', () => {
    for (const { exercises } of plan.categories) {
      const [first] = exercises
      expect(first).toBeDefined()
      expect(new Set(exercises.map((each) => each.measureType)).size).toBe(1)
      for (const { ladder, startStep } of exercises) {
        if (ladder) expect(ladder).toContain(startStep)
        else expect(startStep).toBeUndefined()
      }
    }
  })

  it('advises another Built-in plan', () => {
    expect(builtInPlans.map((each) => each.id)).toContain(plan.advice.other)
    expect(plan.advice.other).not.toBe(plan.id)
  })
})
