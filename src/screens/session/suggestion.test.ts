import { describe, expect, it } from 'vitest'
import { suggest } from './suggestion.ts'

const reps = (value: number) => ({ measureType: 'reps' as const, value })

describe('the suggestion', () => {
  it('is the lower bound of the Prescription without a last time', () => {
    expect(suggest([], 0, 'reps', { min: 6, max: 8 })).toEqual({ value: 6 })
  })

  it('is 5 reps or 10 seconds without a Prescription either', () => {
    expect(suggest([], 0, 'reps')).toEqual({ value: 5 })
    expect(suggest([], 0, 'seconds')).toEqual({ value: 10 })
  })

  it('passes over an empty place for the last Set that was done', () => {
    expect(suggest([reps(8), null, reps(6), null], 1, 'reps')).toEqual({ value: 6 })
  })

  it('takes nothing from a Set that counted something else', () => {
    expect(suggest([reps(8)], 0, 'seconds')).toEqual({ value: 10 })
  })
})
