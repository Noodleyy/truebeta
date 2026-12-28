import * as v from 'valibot'
import { describe, expect, expectTypeOf, it } from 'vitest'
import sample from '../test/fixtures/export-v3.json' with { type: 'json' }
import sampleV1 from '../test/fixtures/export-v1.json' with { type: 'json' }
import sampleV2 from '../test/fixtures/export-v2.json' with { type: 'json' }
import type { Exercise } from './exercises.ts'
import {
  exportFileSchema,
  exportFileV1Schema,
  exportFileV2Schema,
  type ExportFile,
} from './exportFormat.ts'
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

describe('format version 3', () => {
  it('describes the records as the app stores them', () => {
    // A field added to a record type fails here: the format then needs a new version.
    expectTypeOf<ExportFile['exercises'][number]>().toEqualTypeOf<Exercise>()
    expectTypeOf<ExportFile['routines'][number]>().toEqualTypeOf<Routine>()
    expectTypeOf<ExportFile['sessions'][number]>().toEqualTypeOf<Session>()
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
  ])('refuses an unknown field in %s', (_, change) => {
    expect(accepts(change)).toBe(false)
  })

  it.each(['id', 'createdAt', 'updatedAt', 'deletedAt'])('requires %s on a record', (field) => {
    for (const kind of ['exercises', 'routines', 'sessions'] as const) {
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
    expect(accepts((file) => Object.assign(file, { routines: [], sessions: [] }))).toBe(true)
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
