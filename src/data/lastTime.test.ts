import { describe, expect, it, vi } from 'vitest'
import { db } from './db.ts'
import {
  addStep,
  createExercise,
  removeStep,
  setUsesAddedWeight,
  type Exercise,
} from './exercises.ts'
import { exportFileMarker } from './exportFormat.ts'
import { mergeImportFile, readImportFile } from './importFile.ts'
import { earlierSessions, suggest } from './lastTime.ts'
import { createRoutine, updateRoutine, type Prescription, type Routine } from './routines.ts'
import {
  addSessionExercise,
  lastTimes,
  logSet,
  setAddedWeight,
  setStep,
  startSession,
  type PlannedSession,
  type Session,
} from './sessions.ts'

/** Each thing that happens is on a later day of March. */
let today = 0
function nextDay() {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 2, ++today))
}

const range = (min: number, max = min) => ({ min, max })

/** A Front lever row with its steps, by name. */
async function row() {
  today = 0
  nextDay()
  const { id } = await createExercise({ name: 'Front lever row', measureType: 'reps' })
  for (const name of ['Tuck', 'Advanced tuck', 'Straddle']) await addStep(id, name)
  const exercise = (await db.exercises.get(id))!
  const step = (name: string) => exercise.ladder!.find((each) => each.name === name)!.id
  return { exercise, step }
}

type Planned = Partial<Omit<Prescription, 'step' | 'addedWeight'>> & {
  step?: string
  addedWeight?: Prescription['addedWeight'] | undefined
}

const prescription = ({ id }: Exercise, { step, ...planned }: Planned = {}): Prescription => ({
  id: crypto.randomUUID(),
  exerciseId: id,
  sets: range(3),
  amount: range(8, 12),
  ...(step && { step: { from: step, to: step } }),
  ...(planned as Partial<Prescription>),
})

function routine(prescriptions: Prescription[]) {
  nextDay()
  return createRoutine({ name: 'Pull day', icon: 'strength', colour: 1, prescriptions })
}

/** Stores the Routine again with its first Prescription changed. */
async function change({ id }: Routine, changes: Planned) {
  nextDay()
  const stored = (await db.routines.get(id))!
  const [first, ...others] = stored.prescriptions
  const { step, ...rest } = changes
  await updateRoutine(id, {
    ...stored,
    prescriptions: [
      {
        ...first!,
        ...(rest as Partial<Prescription>),
        ...(step && { step: { from: step, to: step } }),
      },
      ...others,
    ],
  })
}

/** What was done in a Session: on which step and with which weight, and the reps. */
interface Done {
  step?: string
  addedWeight?: number
  reps?: number[]
}

async function start({ id }: Routine, planned?: PlannedSession) {
  nextDay()
  return startSession((await db.routines.get(id))!, planned)
}

async function log(session: Session, { step, addedWeight, reps = [10] }: Done, at = 0) {
  const { id } = session.exercises[at]!
  if (step) await setStep(session.id, id, step)
  if (addedWeight !== undefined) await setAddedWeight(session.id, id, addedWeight)
  for (const [index, value] of reps.entries()) {
    await logSet(session.id, id, index, { measureType: 'reps', value })
  }
}

/** Starts the Routine and does its first Exercise. */
async function train(of: Routine, done: Done = {}, planned?: PlannedSession) {
  const session = await start(of, planned)
  await log(session, done)
  return session
}

const cycle = { cycleId: 'cycle', week: 6, deload: true, weekChoiceId: 'choice' }
const deload = { planId: 'plan', cycle }

/** What the Session starts with, for one of its Exercises. */
const startsWith = ({ exercises }: Session, at = 0) => ({
  step: exercises[at]!.step,
  addedWeight: exercises[at]!.addedWeight,
})

/** The number and the "last time" value of its first Set, as the log screen works them out. */
async function number(sessionId: string, at = 0, index = 0) {
  const session = (await db.sessions.get(sessionId))!
  const current = session.exercises[at]!
  const last = (await lastTimes(session)).get(current.id)!
  return suggest(last, current, {
    index,
    measureType: 'reps',
    amount: session.prescriptions.find((each) => each.id === current.prescriptionId)?.amount,
    deload: session.deload,
  })
}

describe('one Exercise with two ranges', () => {
  it('keeps the step, the weight and the number of each apart', async () => {
    const { exercise, step } = await row()
    const heavy = await routine([prescription(exercise, { amount: range(1, 5) })])
    const light = await routine([prescription(exercise)])
    await train(heavy, { step: step('Straddle'), addedWeight: 5, reps: [3] })
    await train(light, { step: step('Tuck'), addedWeight: 2, reps: [11] })

    const next = await start(heavy)

    expect(startsWith(next)).toEqual({ step: step('Straddle'), addedWeight: 5 })
    expect(await number(next.id)).toEqual({ value: 3, hint: 3 })
    const other = await start(light)
    expect(startsWith(other)).toEqual({ step: step('Tuck'), addedWeight: 2 })
    expect(await number(other.id)).toEqual({ value: 11, hint: 11 })
  })

  it('pairs an Exercise that comes twice with the same range by its turn', async () => {
    const { exercise } = await row()
    const twice = await routine([
      prescription(exercise),
      prescription(exercise, { amount: range(1, 5) }),
      prescription(exercise),
    ])
    const first = await start(twice)
    for (const [at, value] of [9, 3, 11].entries()) await log(first, { reps: [value] }, at)

    const next = await start(twice)

    expect([
      (await number(next.id, 0)).value,
      (await number(next.id, 1)).value,
      (await number(next.id, 2)).value,
    ]).toEqual([9, 3, 11])
  })
})

describe('a step or weight the athlete just chose', () => {
  it('goes first until the Exercise was done with that range', async () => {
    const { exercise, step } = await row()
    const pull = await routine([
      prescription(exercise, { step: step('Tuck'), addedWeight: range(5) }),
    ])
    await train(pull)

    await change(pull, { step: step('Advanced tuck'), addedWeight: range(10) })
    const chosen = await start(pull)
    expect(startsWith(chosen)).toEqual({ step: step('Advanced tuck'), addedWeight: 10 })

    // Done on something else: that is what counts from now on.
    await log(chosen, { step: step('Straddle'), addedWeight: 2 })
    expect(startsWith(await start(pull))).toEqual({ step: step('Straddle'), addedWeight: 2 })
  })

  it('keeps step and weight apart', async () => {
    const { exercise, step } = await row()
    const pull = await routine([
      prescription(exercise, { step: step('Tuck'), addedWeight: range(5) }),
    ])
    await train(pull, { step: step('Straddle') })

    await change(pull, { addedWeight: range(10) })

    expect(startsWith(await start(pull))).toEqual({ step: step('Straddle'), addedWeight: 10 })
  })

  it('can be to go without the weight', async () => {
    const { exercise } = await row()
    const pull = await routine([prescription(exercise, { addedWeight: range(5) })])
    await train(pull)

    await change(pull, { addedWeight: undefined })

    expect(startsWith(await start(pull)).addedWeight).toBeUndefined()
  })

  it('is used by every Routine that has the Exercise with that range', async () => {
    const { exercise, step } = await row()
    const first = await routine([prescription(exercise, { step: step('Tuck') })])
    const second = await routine([prescription(exercise)])
    await train(first)

    await change(first, { step: step('Advanced tuck') })

    expect(startsWith(await start(second)).step).toBe(step('Advanced tuck'))
  })

  it('is not one that was stored again unchanged', async () => {
    const { exercise, step } = await row()
    const pull = await routine([
      prescription(exercise, { step: step('Tuck'), addedWeight: range(5) }),
    ])
    await train(pull, { step: step('Straddle'), addedWeight: 10 })

    await change(pull, { sets: range(4) })

    expect(startsWith(await start(pull))).toEqual({ step: step('Straddle'), addedWeight: 10 })
  })

  it('is what is filled in for an Exercise added to a Routine', async () => {
    const { exercise, step } = await row()
    const first = await routine([prescription(exercise)])
    await train(first, { step: step('Tuck') })

    const second = await routine([
      prescription(exercise, { step: step('Straddle'), addedWeight: range(5) }),
    ])

    expect(startsWith(await start(second))).toEqual({ step: step('Straddle'), addedWeight: 5 })
  })

  it('is not one that came with a Shared Routine', async () => {
    const { exercise, step } = await row()
    const first = await routine([prescription(exercise)])
    await train(first, { step: step('Tuck') })
    // As `addSharedRoutine` stores it: not through `createRoutine`.
    await db.routines.update(first.id, {
      prescriptions: [prescription(exercise, { step: step('Straddle') })],
    })

    expect(startsWith(await start(first)).step).toBe(step('Tuck'))
  })

  it('is used in the Deload week, and not used up by it', async () => {
    const { exercise, step } = await row()
    const pull = await routine([prescription(exercise, { step: step('Tuck') })])
    await train(pull)
    await change(pull, { step: step('Advanced tuck') })

    const light = await train(pull, {}, deload)
    expect(startsWith(light).step).toBe(step('Advanced tuck'))

    expect(startsWith(await start(pull)).step).toBe(step('Advanced tuck'))
  })

  it('is left behind afterwards: the athlete goes on from before the deload', async () => {
    const { exercise, step } = await row()
    const pull = await routine([prescription(exercise, { step: step('Tuck') })])
    await train(pull, { step: step('Straddle'), addedWeight: 5, reps: [11] })
    await train(pull, { step: step('Tuck'), addedWeight: 0, reps: [8] }, deload)

    const next = await start(pull)

    expect(startsWith(next)).toEqual({ step: step('Straddle'), addedWeight: 5 })
    expect(await number(next.id)).toEqual({ value: 11, hint: 11 })
  })

  describe('after its Exercise was swapped in the Routine', () => {
    it('is only what is filled in for the new one', async () => {
      const { exercise, step } = await row()
      const other = await createExercise({ name: 'Barbell row', measureType: 'reps' })
      const pull = await routine([
        prescription(exercise, { step: step('Tuck'), addedWeight: range(5) }),
      ])
      const stored = (await db.routines.get(pull.id))!
      const chosenAt = stored.prescriptions[0]!.stepChosenAt

      // The editor keeps every field and drops the weight and the step.
      nextDay()
      const swapped = { ...stored.prescriptions[0]!, exerciseId: other.id }
      delete swapped.addedWeight
      delete swapped.step
      await updateRoutine(pull.id, { ...stored, prescriptions: [swapped] })

      expect(chosenAt).toEqual(expect.any(Number))
      const [after] = (await db.routines.get(pull.id))!.prescriptions
      expect(after).not.toHaveProperty('stepChosenAt')
      expect(after).not.toHaveProperty('addedWeightChosenAt')
    })

    it('stamps a weight filled in for the new one, though it is the same number', async () => {
      const { exercise } = await row()
      const other = await createExercise({ name: 'Barbell row', measureType: 'reps' })
      const pull = await routine([prescription(exercise, { addedWeight: range(5) })])
      const before = (await db.routines.get(pull.id))!.prescriptions[0]!.addedWeightChosenAt!

      await change(pull, { exerciseId: other.id })

      const [after] = (await db.routines.get(pull.id))!.prescriptions
      expect(after!.addedWeightChosenAt).toBeGreaterThan(before)
    })
  })
})

describe('without a last time with this range', () => {
  it('takes step and weight from the same Prescription when only its range was changed', async () => {
    const { exercise, step } = await row()
    const pull = await routine([
      prescription(exercise, { step: step('Tuck'), addedWeight: range(5) }),
    ])
    await train(pull, { step: step('Straddle'), addedWeight: 10 })
    const other = await routine([prescription(exercise, { amount: range(1, 5) })])
    await train(other, { step: step('Advanced tuck'), addedWeight: 1 })

    await change(pull, { amount: range(6, 10) })
    const next = await start(pull)

    expect(startsWith(next)).toEqual({ step: step('Straddle'), addedWeight: 10 })
    expect(await number(next.id)).toEqual({ value: 6 })
  })

  it('takes what the Routine plans before the last time with another range', async () => {
    const { exercise, step } = await row()
    const other = await routine([prescription(exercise, { amount: range(1, 5) })])
    await train(other, { step: step('Straddle'), addedWeight: 10 })
    const pull = await routine([
      prescription(exercise, { step: step('Tuck'), addedWeight: range(5) }),
    ])
    // Without the stamps, as a Shared Routine comes.
    await db.routines.update(pull.id, {
      prescriptions: [prescription(exercise, { step: step('Tuck'), addedWeight: range(5) })],
    })

    const next = await start(pull)

    expect(startsWith(next)).toEqual({ step: step('Tuck'), addedWeight: 5 })
    expect(await number(next.id)).toEqual({ value: 8 })
  })

  it('takes the last time with another range when nothing is planned', async () => {
    const { exercise, step } = await row()
    const other = await routine([prescription(exercise, { amount: range(1, 5) })])
    await train(other, { step: step('Straddle'), addedWeight: 10 })

    const next = await start(await routine([prescription(exercise)]))

    expect(startsWith(next)).toEqual({ step: step('Straddle'), addedWeight: 10 })
  })

  it('takes the first step without Added weight when there is nothing else', async () => {
    const { exercise, step } = await row()

    const next = await start(await routine([prescription(exercise)]))

    expect(startsWith(next)).toEqual({ step: step('Tuck'), addedWeight: undefined })
  })

  it('starts an Exercise that does not use Added weight without it', async () => {
    const { exercise } = await row()
    const pull = await routine([prescription(exercise, { addedWeight: range(5) })])
    await setUsesAddedWeight(exercise.id, false)

    expect(startsWith(await start(pull)).addedWeight).toBeUndefined()
  })
})

describe('the suggested number', () => {
  it('follows the step and weight of the Session, and comes back with them', async () => {
    const { exercise, step } = await row()
    const pull = await routine([prescription(exercise)])
    await train(pull, { step: step('Advanced tuck'), reps: [9] })
    await train(pull, { step: step('Tuck'), reps: [12] })
    const next = await start(pull)
    const current = next.exercises[0]!.id

    expect((await number(next.id)).value).toBe(12)
    await setStep(next.id, current, step('Advanced tuck'))
    expect((await number(next.id)).value).toBe(9)
    await setStep(next.id, current, step('Straddle'))
    expect((await number(next.id)).value).toBe(8)
    await setStep(next.id, current, step('Tuck'))
    expect((await number(next.id)).value).toBe(12)
    await setAddedWeight(next.id, current, 5)
    expect((await number(next.id)).value).toBe(8)
    await setAddedWeight(next.id, current, undefined)
    expect((await number(next.id)).value).toBe(12)
    // Last time itself stays what it was.
    await setAddedWeight(next.id, current, 5)
    expect((await number(next.id)).hint).toBe(12)
  })

  it('is that of the same Set, otherwise of the final one', async () => {
    const { exercise } = await row()
    const pull = await routine([prescription(exercise)])
    await train(pull, { reps: [12, 11] })
    const next = await start(pull)

    expect(await number(next.id, 0, 1)).toEqual({ value: 11, hint: 11 })
    expect(await number(next.id, 0, 2)).toEqual({ value: 11 })
  })

  it('is the low end of the range in the Deload week', async () => {
    const { exercise, step } = await row()
    const pull = await routine([prescription(exercise)])
    await train(pull, { step: step('Straddle'), addedWeight: 5, reps: [11] })

    const light = await start(pull, deload)

    expect(startsWith(light)).toEqual({ step: step('Straddle'), addedWeight: 5 })
    expect(await number(light.id)).toEqual({ value: 8, hint: 11 })
  })
})

describe('an Exercise added during a Session', () => {
  it('looks at the last time with any range', async () => {
    const { exercise, step } = await row()
    await train(await routine([prescription(exercise, { amount: range(1, 5) })]), {
      step: step('Straddle'),
      addedWeight: 5,
      reps: [3],
    })
    const next = await start(await routine([]))
    await addSessionExercise(next.id, exercise.id)
    const added = (await db.sessions.get(next.id))!

    expect(startsWith(added)).toEqual({ step: step('Straddle'), addedWeight: 5 })
    expect(await number(added.id)).toEqual({ value: 3, hint: 3 })
    // Nothing was done on this step: the number stays.
    await setStep(added.id, added.exercises[0]!.id, step('Tuck'))
    expect((await number(added.id)).value).toBe(3)
  })
})

describe('the earlier Sessions of an Exercise with a range', () => {
  it('are the latest first, without those of a Deload week', async () => {
    const { exercise } = await row()
    const pull = await routine([prescription(exercise)])
    const other = await routine([prescription(exercise, { amount: range(1, 5) })])
    const first = await train(pull)
    await train(other)
    await train(pull, {}, deload)
    const second = await train(pull)
    await start(pull)

    const found = earlierSessions(await db.sessions.toArray(), exercise.id, range(8, 12))

    expect(found.map((each) => each.session.id)).toEqual([second.id, first.id])
  })
})

describe('after a Merge of two devices', () => {
  const everything = async () => ({
    format: exportFileMarker,
    formatVersion: 4,
    exportedAt: Date.now(),
    appVersion: '0.7.0',
    exercises: await db.exercises.toArray(),
    routines: await db.routines.toArray(),
    sessions: await db.sessions.toArray(),
    plans: [],
    cycles: [],
  })
  const merge = (file: object) => mergeImportFile(readImportFile(JSON.stringify(file)))
  const restore = async (file: Awaited<ReturnType<typeof everything>>) => {
    await db.delete()
    await db.open()
    await merge(file)
  }

  /** Both devices start the same, then one chooses a step and the other trains on the old one. */
  async function twoDevices(first: 'choice' | 'training') {
    const { exercise, step } = await row()
    const pull = await routine([prescription(exercise, { step: step('Tuck') })])
    await train(pull)
    const both = await everything()

    const choose = () => change(pull, { step: step('Advanced tuck') })
    const trainOld = () => train(pull, { step: step('Tuck') })
    await (first === 'choice' ? choose() : trainOld())
    const phone = await everything()
    await restore(both)
    await (first === 'choice' ? trainOld() : choose())
    const tablet = await everything()
    return { pull, step, phone, tablet }
  }

  it.each([
    ['phone into tablet', 'phone'],
    ['tablet into phone', 'tablet'],
  ] as const)('training that was later than the choice wins, %s', async (_, from) => {
    const { pull, step, phone, tablet } = await twoDevices('choice')
    if (from === 'phone') await merge(phone)
    else {
      await restore(phone)
      await merge(tablet)
    }

    expect(startsWith(await start(pull)).step).toBe(step('Tuck'))
  })

  it.each([
    ['phone into tablet', 'phone'],
    ['tablet into phone', 'tablet'],
  ] as const)('a choice that was later than the training wins, %s', async (_, from) => {
    const { pull, step, phone, tablet } = await twoDevices('training')
    if (from === 'phone') await merge(phone)
    else {
      await restore(phone)
      await merge(tablet)
    }

    expect(startsWith(await start(pull)).step).toBe(step('Advanced tuck'))
  })
})

describe('the number without anything to compare with', () => {
  const none = { sessions: [], turn: 0 }

  it('is the low end of the range', () => {
    expect(suggest(none, {}, { index: 0, measureType: 'reps', amount: range(6, 8) })).toEqual({
      value: 6,
    })
  })

  it('is left to the screen without a range either', () => {
    expect(suggest(none, {}, { index: 0, measureType: 'reps' })).toEqual({})
  })

  it('takes nothing from a Set that counted something else', () => {
    const sets = [{ measureType: 'reps' as const, value: 8 }]
    const last = { id: 'a', exerciseId: 'b', sets }

    expect(
      suggest({ last, sessions: [[last]], turn: 0 }, {}, { index: 0, measureType: 'seconds' }),
    ).toEqual({})
  })

  it('passes over an empty place for the last Set that was done', () => {
    const sets = [{ measureType: 'reps' as const, value: 8 }, null]
    const last = { id: 'a', exerciseId: 'b', sets }

    expect(
      suggest({ last, sessions: [[last]], turn: 0 }, {}, { index: 1, measureType: 'reps' }),
    ).toEqual({ value: 8 })
  })
})

describe('saving a Routine without choosing another start', () => {
  it('is not a choice when only the far end of a planned range changes', async () => {
    const { exercise, step } = await row()
    const pull = await routine([
      prescription(exercise, { step: step('Tuck'), addedWeight: range(5) }),
    ])
    await train(pull, { step: step('Straddle'), addedWeight: 8 })
    const stored = (await db.routines.get(pull.id))!

    nextDay()
    await updateRoutine(pull.id, {
      ...stored,
      prescriptions: [
        {
          ...stored.prescriptions[0]!,
          step: { from: step('Tuck'), to: step('Advanced tuck') },
          addedWeight: range(5, 10),
        },
      ],
    })

    expect(startsWith(await start(pull))).toEqual({ step: step('Straddle'), addedWeight: 8 })
  })

  it('is not a choice when the editor drops a step that was removed from the ladder', async () => {
    const { exercise, step } = await row()
    const planned = { from: step('Tuck'), to: step('Advanced tuck') }
    const pull = await routine([{ ...prescription(exercise), step: planned }])
    await train(pull, { step: step('Straddle') })
    await removeStep(exercise.id, step('Tuck'))

    await change(pull, { step: step('Advanced tuck'), sets: range(4) })

    expect(startsWith(await start(pull)).step).toBe(step('Straddle'))
  })
})
