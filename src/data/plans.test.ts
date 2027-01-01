import { describe, expect, it } from 'vitest'
import { setsOfWeek, stepSetsOfWeek, withSetsOfWeek } from './plans.ts'
import type { Prescription } from './routines.ts'

const prescription = (fields: Partial<Prescription> = {}): Prescription => ({
  id: 'p',
  exerciseId: 'e',
  sets: { min: 2, max: 3 },
  amount: { min: 8, max: 12 },
  ...fields,
})

const one = { min: 1, max: 1 }
const four = { min: 4, max: 4 }

describe('the Sets of a week', () => {
  it('are those of the Prescription in week 1', () => {
    expect(setsOfWeek(prescription({ laterSets: [four] }), 1, false)).toEqual({ min: 2, max: 3 })
  })

  it('are those stored for a later week', () => {
    const planned = prescription({ laterSets: [four, one] })

    expect(setsOfWeek(planned, 2, false)).toEqual(four)
    expect(setsOfWeek(planned, 3, true)).toEqual(one)
  })

  it('are as in week 1 for a week that is left out', () => {
    expect(setsOfWeek(prescription({ laterSets: [four] }), 3, false)).toEqual({ min: 2, max: 3 })
  })

  it('are 1 for a Deload week that is left out', () => {
    expect(setsOfWeek(prescription(), 6, true)).toEqual(one)
  })
})

describe('changing the Sets of a week', () => {
  it('changes week 1 in the Prescription itself', () => {
    expect(withSetsOfWeek(prescription(), 1, four)).toEqual(prescription({ sets: four }))
  })

  it('leaves the weeks before it left out, so that they still follow week 1', () => {
    const changed = withSetsOfWeek(withSetsOfWeek(prescription(), 6, four), 1, one)

    expect([2, 5].map((week) => setsOfWeek(changed, week, false))).toEqual([one, one])
    expect(setsOfWeek(changed, 6, true)).toEqual(four)
  })

  it('changes a later week and no other', () => {
    const changed = withSetsOfWeek(prescription(), 3, four)

    expect([1, 2, 3, 4].map((week) => setsOfWeek(changed, week, false))).toEqual([
      { min: 2, max: 3 },
      { min: 2, max: 3 },
      four,
      { min: 2, max: 3 },
    ])
    expect(setsOfWeek(changed, 6, true)).toEqual(one)
  })

  it('keeps the weeks after it', () => {
    const changed = withSetsOfWeek(prescription({ laterSets: [four, one] }), 2, one)

    expect(changed.laterSets).toEqual([one, one])
  })
})

describe('stepping the Sets of a week', () => {
  it('moves a range as a whole, and stops at 1', () => {
    const fewer = stepSetsOfWeek(prescription(), 3, 6, -1)

    expect(setsOfWeek(fewer, 3, false)).toEqual({ min: 1, max: 2 })
    expect(stepSetsOfWeek(fewer, 3, 6, -1)).toBe(fewer)
    expect(setsOfWeek(fewer, 2, false)).toEqual({ min: 2, max: 3 })
  })
})
