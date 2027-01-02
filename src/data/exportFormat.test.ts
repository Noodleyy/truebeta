import * as v from 'valibot'
import { describe, expect, expectTypeOf, it } from 'vitest'
import sample from '../test/fixtures/export-v5.json' with { type: 'json' }
import sampleV1 from '../test/fixtures/export-v1.json' with { type: 'json' }
import sampleV2 from '../test/fixtures/export-v2.json' with { type: 'json' }
import sampleV4 from '../test/fixtures/export-v4.json' with { type: 'json' }
import sampleV3 from '../test/fixtures/export-v3.json' with { type: 'json' }
import type { Exercise } from './exercises.ts'
import {
  exportFileSchema,
  exportFileV1Schema,
  exportFileV2Schema,
  exportFileV3Schema,
  exportFileV4Schema,
  type ExportFile,
} from './exportFormat.ts'
import type { PancakeMeasurement, Photo } from './measurements.ts'
import type { Cycle, Plan } from './plans.ts'
import type { Routine } from './routines.ts'
import type { Session } from './sessions.ts'

/** The sample with one thing changed. */
function accepts(change: (file: typeof sample) => void = () => {}) {
  const file = structuredClone(sample)
  change(file)
  return v.safeParse(exportFileSchema, file).success
}

/** To add what the format does not know. */
const extra = (record: object) => Object.assign(record, { colourName: 'Orange' })

describe('format version 5', () => {
  it('describes the records as the app stores them', () => {
    // A field added to a record type fails here: the format then needs a new version.
    expectTypeOf<ExportFile['exercises'][number]>().toEqualTypeOf<Exercise>()
    expectTypeOf<ExportFile['routines'][number]>().toEqualTypeOf<Routine>()
    expectTypeOf<ExportFile['sessions'][number]>().toEqualTypeOf<Session>()
    expectTypeOf<ExportFile['plans'][number]>().toEqualTypeOf<Plan>()
    expectTypeOf<ExportFile['cycles'][number]>().toEqualTypeOf<Cycle>()
    expectTypeOf<ExportFile['measurements'][number]>().toEqualTypeOf<PancakeMeasurement>()
    expectTypeOf<ExportFile['photos'][number]>().toEqualTypeOf<Omit<Photo, 'bytes'>>()
  })

  it('accepts the sample file', () => {
    expect(v.parse(exportFileSchema, sample)).toEqual(sample)
  })

  it.each([
    ['the file', (file: typeof sample) => extra(file)],
    ['an Exercise', (file: typeof sample) => extra(file.exercises[0]!)],
    ['a Progression step', (file: typeof sample) => extra(file.exercises[0]!.ladder![0]!)],
    ['a Routine', (file: typeof sample) => extra(file.routines[0]!)],
    ['a Prescription', (file: typeof sample) => extra(file.routines[0]!.prescriptions[0]!)],
    ['a range', (file: typeof sample) => extra(file.routines[0]!.prescriptions[0]!.sets)],
    ['a step range', (file: typeof sample) => extra(file.routines[0]!.prescriptions[0]!.step!)],
    ['a Session', (file: typeof sample) => extra(file.sessions[0]!)],
    ['a Session exercise', (file: typeof sample) => extra(file.sessions[0]!.exercises[0]!)],
    ['a Set', (file: typeof sample) => extra(file.sessions[0]!.exercises[0]!.sets[0]!)],
    ['a Plan', (file: typeof sample) => extra(file.plans[0]!)],
    ['a Routine of a Plan', (file: typeof sample) => extra(file.plans[0]!.routines[0]!)],
    ['a rest rule', (file: typeof sample) => extra(file.plans[0]!.restRules[0]!)],
    ['a Cycle', (file: typeof sample) => extra(file.cycles[0]!)],
    ['a choice of a week', (file: typeof sample) => extra(file.cycles[0]!.choice)],
    ['a pancake mark', (file: typeof sample) => extra(file.routines[0]!.pancake!)],
    ['a measurement', (file: typeof sample) => extra(file.measurements[0]!)],
    ['a placed point', (file: typeof sample) => extra(file.measurements[0]!.points!.hip)],
    ['a photo', (file: typeof sample) => extra(file.photos[0]!)],
  ])('refuses an unknown field in %s', (_, change) => {
    expect(accepts(change)).toBe(false)
  })

  it.each(['id', 'createdAt', 'updatedAt', 'deletedAt'])('requires %s on a record', (field) => {
    for (const kind of ['exercises', 'routines', 'sessions', 'plans', 'cycles'] as const) {
      expect(accepts((file) => Reflect.deleteProperty(file[kind][0]!, field))).toBe(false)
    }
  })

  it.each([
    ['another marker', { format: 'something-else' }],
    ['another version', { formatVersion: 4 }],
    ['a time that is not whole', { exportedAt: 1.5 }],
  ])('refuses %s', (_, changes) => {
    expect(accepts((file) => Object.assign(file, changes))).toBe(false)
  })

  it('accepts a file with empty lists', () => {
    expect(
      accepts((file) => Object.assign(file, { routines: [], sessions: [], plans: [], cycles: [] })),
    ).toBe(true)
  })
})

describe('RPE', () => {
  const withRpe = (rpe: number) =>
    accepts((file) => Object.assign(file.sessions[0]!.exercises[0]!, { rpe }))

  it.each([1, 10])('accepts %i', (rpe) => {
    expect(withRpe(rpe)).toBe(true)
  })

  it.each([0, 11, 7.5])('refuses %s', (rpe) => {
    expect(withRpe(rpe)).toBe(false)
  })
})

describe('what version 4 added', () => {
  it.each([0, -2.5])('refuses %s kg to go up or down by', (weightIncrement) => {
    expect(accepts((file) => Object.assign(file.exercises[1]!, { weightIncrement }))).toBe(false)
  })

  it('knows no other choice for the Progress hint', () => {
    const change = (file: typeof sample) =>
      Object.assign(file.routines[0]!.prescriptions[0]!, { progressHint: 'sometimes' })

    expect(accepts(change)).toBe(false)
  })

  it('refuses in a Session what only a Routine holds', () => {
    const change = (file: typeof sample) =>
      Object.assign(file.sessions[0]!.prescriptions[0]!, { category: 'vertical-pull' })

    expect(accepts(change)).toBe(false)
  })
})

describe('format version 4', () => {
  it('accepts the sample file', () => {
    expect(v.parse(exportFileV4Schema, sampleV4)).toEqual(sampleV4)
  })

  it('knows no measurements', () => {
    expect(v.safeParse(exportFileV4Schema, { ...sampleV4, measurements: [] }).success).toBe(false)
  })
})

describe('format version 3', () => {
  it('accepts the sample file', () => {
    expect(v.parse(exportFileV3Schema, sampleV3)).toEqual(sampleV3)
  })

  it('knows no Plans', () => {
    expect(v.safeParse(exportFileV3Schema, { ...sampleV3, plans: [] }).success).toBe(false)
  })
})

describe('format version 2', () => {
  it('accepts the sample file', () => {
    expect(v.parse(exportFileV2Schema, sampleV2)).toEqual(sampleV2)
  })

  it('does not know that an Exercise can go without Added weight', () => {
    const file = structuredClone(sampleV2)
    Object.assign(file.exercises[0]!, { noAddedWeight: true })

    expect(v.safeParse(exportFileV2Schema, file).success).toBe(false)
  })
})

describe('format version 1', () => {
  it('accepts the sample file', () => {
    expect(v.parse(exportFileV1Schema, sampleV1)).toEqual(sampleV1)
  })

  it('does not know RPE', () => {
    const file = structuredClone(sampleV1)
    Object.assign(file.sessions[0]!.exercises[0]!, { rpe: 7 })

    expect(v.safeParse(exportFileV1Schema, file).success).toBe(false)
  })
})
