// The Export file's format (docs/export-format.md): version 5, and versions 1 to 4 to upgrade
// from. Any change to what is accepted here is a new version with its own schema. Strict: an unknown
// field is an error.
import * as v from 'valibot'
import { measuresSomething } from './measurements.ts'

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

export const exportFileV3Schema = v.strictObject({
  ...exportFileV2Schema.entries,
  formatVersion: v.literal(3),
  exercises: v.array(exercise),
})

const weekNumber = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
const routineKind = v.picklist(['skill', 'hypertrophy'])

const exerciseV4 = v.strictObject({
  ...exercise.entries,
  weightIncrement: v.exactOptional(v.pipe(v.number(), v.finite(), v.gtValue(0))),
})

// Only a Routine's: a Session's copy of a Prescription keeps the fields of version 1.
const routinePrescriptionV4 = v.strictObject({
  ...prescription.entries,
  laterSets: v.exactOptional(v.array(v.nullable(range))),
  category: v.exactOptional(name),
  progressHint: v.exactOptional(v.picklist(['nearTop', 'everySet', 'off'])),
  stepChosenAt: v.exactOptional(time),
  addedWeightChosenAt: v.exactOptional(time),
})

const routineV4 = v.strictObject({
  ...routine.entries,
  prescriptions: v.array(routinePrescriptionV4),
})

const sessionV4 = v.strictObject({
  ...session.entries,
  planId: v.exactOptional(id),
  cycleId: v.exactOptional(id),
  week: v.exactOptional(weekNumber),
  deload: v.exactOptional(v.boolean()),
  weekChoiceId: v.exactOptional(id),
})

const plan = v.strictObject({
  ...storedRecord,
  builtIn: name,
  name,
  weeks: weekNumber,
  routines: v.array(v.strictObject({ routineId: id, kind: routineKind })),
  restRules: v.array(v.strictObject({ after: routineKind, before: routineKind, fullDays: count })),
  archived: v.exactOptional(v.boolean()),
})

const cycle = v.strictObject({
  ...storedRecord,
  planId: id,
  choice: v.strictObject({ id, week: weekNumber, at: time }),
  wentOnAt: v.exactOptional(time),
  ended: v.exactOptional(v.picklist(['stopped', 'finished'])),
  stoppedAt: v.exactOptional(time),
  adviceAnswered: v.exactOptional(v.boolean()),
})

export const exportFileV4Schema = v.strictObject({
  ...exportFileV3Schema.entries,
  formatVersion: v.literal(4),
  exercises: v.array(exerciseV4),
  routines: v.array(routineV4),
  sessions: v.array(sessionV4),
  plans: v.array(plan),
  cycles: v.array(cycle),
})

const tensingSeconds = v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(60))

const tensing = v.exactOptional(v.strictObject({ tense: tensingSeconds, relax: tensingSeconds }))

const exerciseV5 = v.strictObject({
  ...exerciseV4.entries,
  stretch: v.exactOptional(name),
})

const routinePrescriptionV5 = v.pipe(
  v.strictObject({
    ...routinePrescriptionV4.entries,
    tensing,
    progressHint: v.exactOptional(v.picklist(['nearTop', 'everySet', 'off', 'deeperFirst'])),
  }),
  // A tempo, or the seconds of tensing and relaxing.
  v.check((each) => each.tempo === undefined || each.tensing === undefined),
)

const sessionPrescriptionV5 = v.pipe(
  v.strictObject({ ...prescription.entries, tensing }),
  // A tempo, or the seconds of tensing and relaxing.
  v.check((each) => each.tempo === undefined || each.tensing === undefined),
)

const routineV5 = v.strictObject({
  ...routine.entries,
  prescriptions: v.array(routinePrescriptionV5),
  pancake: v.exactOptional(
    v.strictObject({
      rhythm: v.nullable(v.picklist([3, 4, 5, 6, 7])),
      putAway: v.exactOptional(
        v.strictObject({ level: v.picklist([1, 2, 3, 4]), measuredAt: time }),
      ),
    }),
  ),
})

const sessionV5 = v.strictObject({
  ...sessionV4.entries,
  prescriptions: v.array(sessionPrescriptionV5),
  exercises: v.array(
    v.strictObject({
      ...sessionExercise.entries,
      depth: v.exactOptional(v.picklist(['deeper', 'asDeep', 'lessDeep'])),
    }),
  ),
})

const coordinate = v.pipe(v.number(), v.finite())
const point = v.strictObject({ x: coordinate, y: coordinate })

const measurement = v.pipe(
  v.strictObject({
    ...storedRecord,
    measuredAt: time,
    angle: v.exactOptional(v.pipe(v.number(), v.integer(), v.minValue(-180), v.maxValue(180))),
    touchPoints: v.array(v.picklist(['forehead', 'nose', 'chin', 'chest', 'belly'])),
    points: v.exactOptional(
      v.strictObject({
        hip: point,
        shoulder: point,
        floor: v.exactOptional(v.strictTuple([point, point])),
        photoHeight: v.pipe(v.number(), v.finite(), v.gtValue(0)),
      }),
    ),
    feet: v.exactOptional(v.picklist(['left', 'right'])),
    photoId: v.exactOptional(id),
    note: v.string(),
  }),
  v.check((each) => measuresSomething(each)),
)

const pixels = v.pipe(v.number(), v.safeInteger(), v.minValue(1))

/** Everything but its picture, which is not in the JSON file. */
const photo = v.strictObject({ ...storedRecord, width: pixels, height: pixels })

export const exportFileSchema = v.strictObject({
  ...exportFileV4Schema.entries,
  formatVersion: v.literal(5),
  exercises: v.array(exerciseV5),
  routines: v.array(routineV5),
  sessions: v.array(sessionV5),
  measurements: v.array(measurement),
  photos: v.array(photo),
})

export type ExportFile = v.InferOutput<typeof exportFileSchema>
