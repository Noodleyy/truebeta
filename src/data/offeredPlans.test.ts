import { describe, expect, it } from 'vitest'
import { builtInPlans, type BuiltInPlan } from './builtInPlans.ts'
import type { Stored } from './addShared.ts'
import type { Exercise } from './exercises.ts'
import { categoryOptions } from './offeredPlans.ts'
import type { Routine } from './routines.ts'
import type { Session } from './sessions.ts'

const [hypertrophy] = builtInPlans as [BuiltInPlan]
const category = (id: string) => hypertrophy.categories.find((each) => each.id === id)!

const stamp = { createdAt: 1, updatedAt: 1, deletedAt: null }
const steps = (...names: string[]) => names.map((name) => ({ id: name, name }))
const own = (id: string, name: string, fields: Partial<Exercise> = {}): Exercise => ({
  ...stamp,
  id,
  name,
  measureType: 'reps',
  ...fields,
})

/** One logged Set of the Exercise on a step, with a range. */
const trained = (
  startedAt: number,
  exerciseId: string,
  step: string,
  min: number,
  max: number,
  fields: Partial<Session> = {},
): Session =>
  ({
    ...stamp,
    id: `session-${startedAt}`,
    name: 'Session',
    icon: 'strength',
    colour: 1,
    startedAt,
    routineId: null,
    note: '',
    prescriptions: [{ id: 'p', exerciseId, sets: { min: 1, max: 1 }, amount: { min, max } }],
    exercises: [
      {
        id: 'e',
        exerciseId,
        prescriptionId: 'p',
        step,
        note: '',
        sets: [{ measureType: 'reps', value: min }],
      },
    ],
    ...fields,
  }) as Session

const stored = (exercises: Exercise[] = [], sessions: Session[] = []): Stored => ({
  exercises,
  sessions,
  routines: [],
})

const first = (id: string, data: Stored) => categoryOptions(category(id), data).offered[0]!

const pull = own('pull', 'Front lever pull', {
  ladder: steps('Tuck', 'Advanced tuck', 'Straddle'),
})

describe('What a category of a Built-in plan can be filled with', () => {
  it('is the plan’s Exercise on the plan’s step for an athlete without it', () => {
    expect(first('straight-arm-dynamic', stored())).toMatchObject({
      name: 'Front lever pull',
      exercise: { name: 'Front lever pull' },
      own: false,
      comesBack: false,
      step: 'Tuck',
      steps: ['Scapula pull', 'Tuck', 'Advanced tuck', 'One leg', 'Straddle', 'Full'],
    })
  })

  it('is their own of that name, which comes back from Archived', () => {
    const data = stored([{ ...pull, archived: true }])

    expect(first('straight-arm-dynamic', data)).toMatchObject({
      exercise: { id: 'pull' },
      own: true,
      comesBack: true,
      step: 'Tuck',
    })
  })

  it('starts on the step of last time with this range, before that of another range', () => {
    const data = stored(
      [pull],
      [trained(1, 'pull', 'Straddle', 1, 5), trained(2, 'pull', 'Advanced tuck', 8, 12)],
    )

    expect(first('straight-arm-dynamic', data).step).toBe('Straddle')
  })

  it('starts on the step of last time with any range without one with this range', () => {
    const data = stored([pull], [trained(1, 'pull', 'Advanced tuck', 8, 12)])

    expect(first('straight-arm-dynamic', data).step).toBe('Advanced tuck')
  })

  it('shows the step that the plan starts on where their ladder lacks it', () => {
    const data = stored([own('pull', 'Front lever pull', { ladder: steps('Full') })])

    expect(first('straight-arm-dynamic', data)).toMatchObject({
      steps: ['Tuck', 'Full'],
      step: 'Tuck',
    })
  })

  it('offers their other Exercises of the Measure type, without Archived ones', () => {
    const data = stored([
      own('chin', 'Chin-up'),
      own('old', 'Old row', { archived: true }),
      own('hang', 'Hang', { measureType: 'seconds' }),
      own('pullup', 'Pull-up'),
    ])

    const options = categoryOptions(category('vertical-pull'), data)

    expect(options.offered.map((each) => [each.name, each.own])).toEqual([
      ['Pull-up', true],
      ['Assisted pull-up', false],
      ['Lat pulldown', false],
    ])
    expect(options.others.map((each) => each.name)).toEqual(['Chin-up'])
    // The plan has no step for it.
    expect(options.others[0]!.step).toBeUndefined()
  })
})

describe('filling in from a Plan', () => {
  const rows = category('horizontal-pull')
  const ladder = steps('Incline', 'Horizontal')
  const row = own('row', 'Bodyweight row', { ladder })
  const routine = (exerciseId: string) =>
    ({
      ...stamp,
      id: 'routine',
      prescriptions: [
        {
          id: 'p',
          exerciseId,
          category: rows.id,
          sets: { min: 2, max: 2 },
          amount: rows.amount,
          step: { from: 'Incline', to: 'Incline' },
        },
      ],
    }) as unknown as Routine
  const fill = (sessions: Session[], exercise = row) =>
    categoryOptions(rows, { exercises: [exercise], routines: [], sessions }, [routine('row')])

  it('takes the Exercise of the first Prescription, with its planned step', () => {
    expect(fill([]).filled).toEqual({ key: 'row', step: 'Incline' })
  })

  it('takes the step of last time over the planned one', () => {
    expect(fill([trained(5, 'row', 'Horizontal', 8, 12)]).filled).toEqual({
      key: 'row',
      step: 'Horizontal',
    })
  })

  it('offers an Archived one that the athlete does in the Plan', () => {
    const lat = own('lat', 'Seal row', { archived: true })
    const filled = categoryOptions(rows, { exercises: [lat], routines: [], sessions: [] }, [
      routine('lat'),
    ])

    expect(filled.filled?.key).toBe('lat')
    expect(filled.others.map((each) => each.name)).toEqual(['Seal row'])
  })

  it("keeps the plan's own first choice without one of the right Measure type", () => {
    expect(fill([], { ...row, measureType: 'seconds' }).filled).toBeUndefined()
  })
})
