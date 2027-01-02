import { describe, expect, it } from 'vitest'
import { compareMeasurements } from './compareMeasurements.ts'
import type { TouchPoint } from './measurements.ts'

const measured = (angle?: number, ...touchPoints: TouchPoint[]) => ({
  ...(angle !== undefined && { angle }),
  touchPoints,
})

describe('how a measurement compares with the one before', () => {
  it('is deeper by Touch points: chest or belly above the head, above nothing', () => {
    expect(compareMeasurements(measured(40, 'forehead'), measured(30))).toEqual({
      result: 'deeperByTouch',
    })
    expect(compareMeasurements(measured(undefined, 'belly'), measured(20, 'chin'))).toEqual({
      result: 'deeperByTouch',
    })
    expect(compareMeasurements(measured(undefined, 'chest'), measured(undefined, 'nose'))).toEqual({
      result: 'deeperByTouch',
    })
  })

  it('says by how much with more than 5° less', () => {
    expect(compareMeasurements(measured(73), measured(79))).toEqual({
      result: 'deeper',
      degrees: 6,
    })
    expect(compareMeasurements(measured(-6, 'nose'), measured(6, 'forehead'))).toEqual({
      result: 'deeper',
      degrees: 12,
    })
  })

  it('is about the same up to 5°, either way', () => {
    expect(compareMeasurements(measured(74), measured(79))).toEqual({ result: 'same' })
    expect(compareMeasurements(measured(84), measured(79))).toEqual({ result: 'same' })
    expect(compareMeasurements(measured(79, 'chest'), measured(79, 'belly'))).toEqual({
      result: 'same',
    })
  })

  it('is less deep with more than 5° more, or with less touching', () => {
    expect(compareMeasurements(measured(85), measured(79))).toEqual({ result: 'less' })
    expect(compareMeasurements(measured(10), measured(30, 'forehead'))).toEqual({
      result: 'less',
    })
    expect(compareMeasurements(measured(undefined, 'chin'), measured(undefined, 'belly'))).toEqual({
      result: 'less',
    })
  })

  it('says nothing on the same level of Touch points when one of the two has no angle', () => {
    expect(compareMeasurements(measured(undefined, 'chest'), measured(20, 'belly'))).toBeUndefined()
    expect(compareMeasurements(measured(20, 'nose'), measured(undefined, 'chin'))).toBeUndefined()
  })
})
