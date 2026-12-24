// Format version 1 of the Export file (docs/export-format.md). Any change to what is accepted here
// is a new version with its own schema. Strict: an unknown field is an error.
import * as v from 'valibot'

export const exportFileMarker = 'training-tracker-export'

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

const exercise = v.strictObject({
  ...storedRecord,
  name,
  measureType,
  ladder: v.exactOptional(v.array(v.strictObject({ id, name }))),
  archived: v.exactOptional(v.boolean()),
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

const sessionExercise = v.strictObject({
  id,
  exerciseId: id,
  prescriptionId: v.exactOptional(id),
  sets: v.array(v.nullable(v.strictObject({ measureType, value: count }))),
  addedWeight: v.exactOptional(amount),
  step: v.exactOptional(id),
  note: v.exactOptional(v.string()),
})

const session = v.strictObject({
  ...storedRecord,
  startedAt: time,
  note: v.string(),
  routineId: v.nullable(id),
  prescriptions: v.array(prescription),
  exercises: v.array(sessionExercise),
})

export const exportFileSchema = v.strictObject({
  format: v.literal(exportFileMarker),
  formatVersion: v.literal(1),
  exportedAt: time,
  appVersion: v.string(),
  exercises: v.array(exercise),
  routines: v.array(routine),
  sessions: v.array(session),
})

export type ExportFile = v.InferOutput<typeof exportFileSchema>
