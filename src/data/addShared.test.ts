import { afterEach, describe, expect, it, vi } from 'vitest'
import { addSharedRoutine, planAdding } from './addShared.ts'
import { db } from './db.ts'
import type { Routine } from './routines.ts'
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
  await Promise.all([db.exercises.clear(), db.routines.clear()])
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
    expect(planAdding(shared, routines).name).toBe(name)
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
