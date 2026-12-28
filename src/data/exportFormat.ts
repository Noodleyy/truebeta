// The Export file's format (docs/export-format.md): version 3, and versions 1 and 2 to upgrade
// from. Any change to what is accepted here is a new version with its own schema. Strict: an unknown field is
// an error.
import * as v from 'valibot'

export const exportFileMarker = 'truebeta-export'

const id = v.pipe(v.string(), v.minLength(1))
const name = v.pipe(v.string(), v.minLength(1))
/** A UTC instant in epoch milliseconds, within what a Date can hold. */
const time = v.pipe(v.number(), v.safeInteger(), v.minValue(-8.64e15), v.maxValue(8.64e15))
const count = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const amount = v.pipe(v.number(), v.finite(), v.minValue(0))
// Written out, not taken from the app: a new choice there must not widen this version unnoticed. The
// type test fails until the format follows.
const measureType = v.picklist(['reps', 'seconds'])
const icon = v.picklist(['power', 'strength', 'flexibility', 'endurance', 'climbing', 'favourite'])
const colour = v.picklist([1, 2, 3, 4, 5, 6])

const storedRecord = {
  id,
  createdAt: time,
  updatedAt: time,
  deletedAt: v.nullable(time),
}

const exerciseV2 = v.strictObject({
  ...storedRecord,
  name,
  measureType,
  ladder: v.exactOptional(v.array(v.strictObject({ id, name }))),
  archived: v.exactOptional(v.boolean()),
})

const exercise = v.strictObject({
  ...exerciseV2.entries,
  noAddedWeight: v.exactOptional(v.boolean()),
})

const range = v.strictObject({ min: amount, max: amount })

const prescription = v.strictObject({
  id,
  exerciseId: id,
  sets: range,
  amount: range,
  addedWeight: v.exactOptional(range),
  rest: v.exactOptional(range),
  tempo: v.exactOptional(v.pipe(v.string(), v.regex(/^\d{4}$/))),
  step: v.exactOptional(v.strictObject({ from: id, to: id })),
})

const routine = v.strictObject({
  ...storedRecord,
  name,
  icon,
  colour,
  prescriptions: v.array(prescription),
  archived: v.exactOptional(v.boolean()),
})

const sessionExerciseV1 = v.strictObject({
  id,
  exerciseId: id,
  prescriptionId: v.exactOptional(id),
  sets: v.array(v.nullable(v.strictObject({ measureType, value: count }))),
  addedWeight: v.exactOptional(amount),
  step: v.exactOptional(id),
  note: v.exactOptional(v.string()),
})

const sessionExercise = v.strictObject({
  ...sessionExerciseV1.entries,
  rpe: v.exactOptional(v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(10))),
})

const sessionV1 = v.strictObject({
  ...storedRecord,
  startedAt: time,
  note: v.string(),
  routineId: v.nullable(id),
  prescriptions: v.array(prescription),
  exercises: v.array(sessionExerciseV1),
})

const session = v.strictObject({
  ...sessionV1.entries,
  exercises: v.array(sessionExercise),
})

export const exportFileV1Schema = v.strictObject({
  format: v.literal(exportFileMarker),
  formatVersion: v.literal(1),
  exportedAt: time,
  appVersion: v.string(),
  exercises: v.array(exerciseV2),
  routines: v.array(routine),
  sessions: v.array(sessionV1),
})

export const exportFileV2Schema = v.strictObject({
  ...exportFileV1Schema.entries,
  formatVersion: v.literal(2),
  sessions: v.array(session),
})

export const exportFileSchema = v.strictObject({
  ...exportFileV2Schema.entries,
  formatVersion: v.literal(3),
  exercises: v.array(exercise),
})

export type ExportFile = v.InferOutput<typeof exportFileSchema>
