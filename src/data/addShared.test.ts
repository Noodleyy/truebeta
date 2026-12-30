import { afterEach, describe, expect, it, vi } from 'vitest'
import { addSharedRoutine, planAdding } from './addShared.ts'
import { db } from './db.ts'
import type { Exercise } from './exercises.ts'
import type { Routine } from './routines.ts'
import type { Session } from './sessions.ts'
import type { SharedRoutine } from './shareLink.ts'
import { StorageFullError } from './storage.ts'

const stamp = { createdAt: 1, updatedAt: 1, deletedAt: null }

const shared: SharedRoutine = {
  name: 'Pull day',
  icon: 'power',
  colour: 2,
  exercises: [
    {
      id: 'e0',
      name: 'Front lever',
      measureType: 'seconds',
      noAddedWeight: true,
      // Two steps with one name: a Prescription means the second.
      ladder: [
        { id: 'e0s0', name: 'Tuck' },
        { id: 'e0s1', name: 'Tuck' },
        { id: 'e0s2', name: 'Straddle' },
      ],
    },
    { id: 'e1', name: 'Pull-up', measureType: 'reps' },
  ],
  prescriptions: [
    {
      id: 'p0',
      exerciseId: 'e0',
      sets: { min: 3, max: 3 },
      amount: { min: 10, max: 10 },
      step: { from: 'e0s1', to: 'e0s2' },
    },
    {
      id: 'p1',
      exerciseId: 'e1',
      sets: { min: 3, max: 4 },
      amount: { min: 5, max: 5 },
      addedWeight: { min: 2.5, max: 5 },
      rest: { min: 90, max: 120 },
      tempo: '3010',
    },
    { id: 'p2', exerciseId: 'e0', sets: { min: 1, max: 1 }, amount: { min: 5, max: 5 } },
  ],
}

const routine = (name: string, fields: Partial<Routine> = {}): Routine => ({
  ...stamp,
  id: name,
  name,
  icon: 'strength',
  colour: 1,
  prescriptions: [],
  ...fields,
})

const stored = async () => ({
  exercises: await db.exercises.toArray(),
  routines: await db.routines.toArray(),
})

afterEach(async () => {
  vi.restoreAllMocks()
  await Promise.all([db.exercises.clear(), db.routines.clear(), db.sessions.clear()])
})

describe('Adding a Shared Routine', () => {
  it('makes a copy of its own, with new ids for everything', async () => {
    expect(await addSharedRoutine(shared)).toBe('Pull day')

    const { exercises, routines } = await stored()
    expect(routines).toHaveLength(1)
    expect(exercises).toHaveLength(2)
    const lever = exercises.find((each) => each.name === 'Front lever')!
    const pullUp = exercises.find((each) => each.name === 'Pull-up')!
    expect(lever).toMatchObject({ measureType: 'seconds', noAddedWeight: true, deletedAt: null })
    expect(lever.ladder!.map((step) => step.name)).toEqual(['Tuck', 'Tuck', 'Straddle'])
    expect(pullUp).not.toHaveProperty('ladder')
    expect(pullUp).not.toHaveProperty('noAddedWeight')

    const [added] = routines
    expect(added).toMatchObject({ name: 'Pull day', icon: 'power', colour: 2, deletedAt: null })
    const [first, second, third] = added!.prescriptions
    expect(first).toMatchObject({
      exerciseId: lever.id,
      step: { from: lever.ladder![1]!.id, to: lever.ladder![2]!.id },
    })
    expect(second).toEqual({ ...shared.prescriptions[1], id: second!.id, exerciseId: pullUp.id })
    expect(third!.exerciseId).toBe(lever.id)

    const ids = [
      added!.id,
      ...exercises.map((each) => each.id),
      ...lever.ladder!.map((step) => step.id),
      ...added!.prescriptions.map((each) => each.id),
    ]
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(id).toMatch(/^[0-9a-f-]{36}$/)
  })

  it('leaves what was there as it was', async () => {
    await db.routines.add(routine('Pull day'))

    expect(await addSharedRoutine(shared)).toBe('Pull day (2)')

    expect(await db.routines.get('Pull day')).toEqual(routine('Pull day'))
  })

  it.each([
    ['no other Routine', [], 'Pull day'],
    ['the name taken', [routine('Pull day')], 'Pull day (2)'],
    ['other capitals and outer spaces', [routine(' PULL day ')], 'Pull day (2)'],
    ['an Archived Routine', [routine('Pull day', { archived: true })], 'Pull day (2)'],
    ['a deleted Routine', [routine('Pull day', { deletedAt: 1 })], 'Pull day'],
    ['(2) taken too', [routine('Pull day'), routine('pull day (2)')], 'Pull day (3)'],
    ['only (2) taken', [routine('Pull day (2)')], 'Pull day'],
  ])('names it with %s', (_, routines, name) => {
    expect(planAdding(shared, { exercises: [], routines, sessions: [] }).name).toBe(name)
  })

  it('stores nothing at all when the device is full', async () => {
    // eslint-disable-next-line @typescript-eslint/unbound-method -- applied to its store below
    const add = IDBObjectStore.prototype.add
    vi.spyOn(IDBObjectStore.prototype, 'add').mockImplementation(function (
      this: IDBObjectStore,
      ...args
    ) {
      // The Exercises fit, the Routine after them does not.
      if (this.name === 'routines') throw new DOMException('Full', 'QuotaExceededError')
      return add.apply(this, args)
    })

    await expect(addSharedRoutine(shared)).rejects.toThrow(StorageFullError)

    expect(await stored()).toEqual({ exercises: [], routines: [] })
  })
})

const own = (id: string, fields: Partial<Exercise> = {}): Exercise => ({
  ...stamp,
  id,
  name: 'Front lever',
  measureType: 'seconds',
  ...fields,
})

/** A Session that started at `startedAt` and logged a Set of the Exercise. */
const trained = (exerciseId: string, startedAt: number): Session => ({
  ...stamp,
  id: `${exerciseId}-${startedAt}`,
  startedAt,
  note: '',
  routineId: null,
  prescriptions: [],
  exercises: [{ id: 'x', exerciseId, sets: [{ measureType: 'seconds', value: 5 }] }],
})

/** The Exercise that the first Prescription of the added Routine is of. */
async function usedForLever() {
  const added = (await db.routines.toArray()).find((each) => each.name === 'Pull day')!
  return added.prescriptions[0]!.exerciseId
}

describe('An Exercise that the receiver already has', () => {
  it('is used as it is, for every place in the Routine', async () => {
    const lever = own('mine', {
      name: '  front LEVER ',
      noAddedWeight: false,
      ladder: [
        { id: 'straddle', name: 'straddle ' },
        { id: 'tuck', name: ' TUCK' },
      ],
    })
    await db.exercises.add(lever)

    await addSharedRoutine(shared)

    // Not touched, so it keeps its `updatedAt`.
    expect(await db.exercises.get('mine')).toEqual(lever)
    expect((await db.exercises.toArray()).map((each) => each.name).sort()).toEqual([
      '  front LEVER ',
      'Pull-up',
    ])
    const [first, , third] = (await db.routines.toArray())[0]!.prescriptions
    expect(first).toMatchObject({ exerciseId: 'mine', step: { from: 'tuck', to: 'straddle' } })
    expect(third!.exerciseId).toBe('mine')
  })

  it.each([
    ['a deleted one', own('mine', { deletedAt: 1 })],
    ['one with another Measure type', own('mine', { measureType: 'reps' })],
  ])('is not %s: a new one is added beside it', async (_, mine) => {
    await db.exercises.add(mine)

    await addSharedRoutine(shared)

    expect(await db.exercises.get('mine')).toEqual(mine)
    expect(await usedForLever()).not.toBe('mine')
    expect(await db.exercises.count()).toBe(3)
  })

  it.each([
    ['the one that is not Archived', [own('a', { archived: true }), own('b')], [trained('a', 9)]],
    [
      'the one trained last',
      [own('a'), own('b', { createdAt: 2 })],
      [trained('a', 5), trained('b', 9)],
    ],
    ['a trained one before an untrained one', [own('a'), own('b')], [trained('b', 9)]],
    ['the oldest', [own('a', { createdAt: 2 }), own('b', { createdAt: 1 })], []],
  ])('is, of two, %s', async (_, exercises, sessions) => {
    await db.exercises.bulkAdd(exercises)
    await db.sessions.bulkAdd(sessions)

    await addSharedRoutine(shared)

    expect(await usedForLever()).toBe('b')
  })

  it('comes back from Archived', async () => {
    const ladder = [
      { id: 'tuck', name: 'Tuck' },
      { id: 'straddle', name: 'Straddle' },
    ]
    await db.exercises.add(own('mine', { archived: true, ladder }))

    await addSharedRoutine(shared)

    const lever = (await db.exercises.get('mine'))!
    expect(lever).toMatchObject({ archived: false, ladder })
    expect(lever.updatedAt).toBeGreaterThan(1)
  })

  it('keeps its added weight off, while the planned weight is stored', async () => {
    const pullUp = own('pull', { name: 'Pull-up', measureType: 'reps', noAddedWeight: true })
    await db.exercises.add(pullUp)

    await addSharedRoutine(shared)

    expect(await db.exercises.get('pull')).toEqual(pullUp)
    const [, second] = (await db.routines.toArray())[0]!.prescriptions
    expect(second!.addedWeight).toEqual({ min: 2.5, max: 5 })
  })

  it('gets the whole ladder when it has none', async () => {
    await db.exercises.add(own('mine'))

    await addSharedRoutine(shared)

    const { ladder } = (await db.exercises.get('mine'))!
    expect(ladder!.map((step) => step.name)).toEqual(['Tuck', 'Tuck', 'Straddle'])
    const [first] = (await db.routines.toArray())[0]!.prescriptions
    expect(first!.step).toEqual({ from: ladder![1]!.id, to: ladder![2]!.id })
  })
})

describe('A planned step that is missing from a ladder', () => {
  const steps = ['Tuck', 'Advanced tuck', 'Straddle', 'Full']
  const planned = (from: number, to: number): SharedRoutine => ({
    ...shared,
    exercises: [
      {
        id: 'e0',
        name: 'Front lever',
        measureType: 'seconds',
        ladder: steps.map((name, at) => ({ id: `s${at}`, name })),
      },
    ],
    prescriptions: [{ ...shared.prescriptions[0]!, step: { from: `s${from}`, to: `s${to}` } }],
  })

  it.each([
    ['after the nearest easier one', 1, 1, ['Mine', 'Tuck', 'Other'], 'Mine,Tuck,+,Other'],
    ['before the nearest harder one', 1, 1, ['Mine', 'Full', 'Straddle'], 'Mine,Full,+,Straddle'],
    ['at the end', 1, 1, ['Mine', 'Other'], 'Mine,Other,+'],
  ])('is added %s', async (_, from, to, mine, expected) => {
    await db.exercises.add(own('mine', { ladder: mine.map((name) => ({ id: name, name })) }))

    await addSharedRoutine(planned(from, to))

    const { ladder } = (await db.exercises.get('mine'))!
    expect(ladder!.map((step) => step.name).join()).toBe(expected.replace('+', 'Advanced tuck'))
    const [only] = (await db.routines.toArray())[0]!.prescriptions
    const added = ladder!.find((step) => step.name === 'Advanced tuck')!
    expect(only!.step).toEqual({ from: added.id, to: added.id })
  })

  it('is added for both ends of a range, and no step between them', async () => {
    await db.exercises.add(own('mine', { ladder: [{ id: 'full', name: 'Full' }] }))

    await addSharedRoutine(planned(0, 2))

    const { ladder } = (await db.exercises.get('mine'))!
    expect(ladder!.map((step) => step.name)).toEqual(['Tuck', 'Straddle', 'Full'])
  })
})
