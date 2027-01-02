import { describe, expect, it } from 'vitest'
import { stretches } from './stretches.ts'

// The numbers are compared with the spec once, not repeated here (docs/testing.md).
it('knows 12 stretches, each under its own id and name', () => {
  expect(new Set(stretches.map((each) => each.id)).size).toBe(12)
  expect(new Set(stretches.map((each) => each.name)).size).toBe(12)
})

it('has a stretch for every part of the workout', () => {
  expect(new Set(stretches.map((each) => each.part))).toEqual(
    new Set(['loosenUp', 'legs', 'mainStretch', 'finish']),
  )
})

describe.each(stretches)('The stretch $name', (stretch) => {
  it('has a dose that a Prescription can hold', () => {
    const ranges = [stretch.sets, stretch.amount, stretch.rest, stretch.addedWeight]
    for (const range of ranges.filter((each) => each !== undefined)) {
      expect(range.min).toBeGreaterThan(0)
      expect(range.max).toBeGreaterThanOrEqual(range.min)
    }
    // A tempo or tensing and relaxing, never both, and the word for the tensing goes with it.
    expect(stretch.tempo !== undefined && stretch.tensing !== undefined).toBe(false)
    expect(stretch.tenseWord !== undefined).toBe(stretch.tensing !== undefined)
    if (stretch.ladder) expect(stretch.ladder).toContain(stretch.startStep)
    else expect(stretch.startStep).toBeUndefined()
    if (stretch.noAddedWeight) expect(stretch.addedWeight).toBeUndefined()
  })

  it('has the sentence and every part of the explanation', () => {
    const texts = [
      stretch.sentence,
      stretch.stretched,
      stretch.working,
      stretch.need,
      stretch.goodToKnow,
      stretch.whenReady,
      ...stretch.steps,
    ]
    for (const text of texts) expect(text.trim()).not.toBe('')
    expect(stretch.steps.length).toBeGreaterThanOrEqual(2)
    expect(stretch.steps.length).toBeLessThanOrEqual(4)
  })
})
