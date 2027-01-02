import { Dexie } from 'dexie'
import { describe, expect, it } from 'vitest'
import { db } from './db.ts'

describe('the database', () => {
  it('gains Sessions without losing what version 1 held', async () => {
    await db.delete()
    const old = new Dexie('truebeta')
    old.version(1).stores({ exercises: 'id', routines: 'id' })
    await old.open()
    await old.table('exercises').add({ id: 'a', name: 'Plank' })
    await old.table('routines').add({ id: 'b', name: 'Core' })
    old.close()

    await db.open()

    expect(await db.exercises.toArray()).toEqual([{ id: 'a', name: 'Plank' }])
    expect(await db.routines.toArray()).toMatchObject([{ id: 'b', name: 'Core' }])
    expect(await db.sessions.toArray()).toEqual([])
  })
})

describe('the database, version 5', () => {
  it('gains measurements and photos, and leaves every record as it was', async () => {
    await db.delete()
    const old = new Dexie('truebeta')
    old.version(1).stores({ exercises: 'id', routines: 'id' })
    old.version(2).stores({ sessions: 'id' })
    old.version(3).stores({})
    old.version(4).stores({ plans: 'id', cycles: 'id' })
    const routine = { id: 'b', name: 'Core', prescriptions: [{ id: 'p' }], updatedAt: 2 }
    const plan = { id: 'd', name: 'Lever', updatedAt: 4 }
    await old.open()
    await old.table('routines').add(routine)
    await old.table('plans').add(plan)
    old.close()

    await db.open()

    expect(await db.routines.toArray()).toEqual([routine])
    expect(await db.plans.toArray()).toEqual([plan])
    expect(await db.measurements.toArray()).toEqual([])
    expect(await db.photos.toArray()).toEqual([])
  })
})

describe('the database, version 4', () => {
  it('gains Plans and Cycles, and leaves every record as it was', async () => {
    await db.delete()
    const old = new Dexie('truebeta')
    old.version(1).stores({ exercises: 'id', routines: 'id' })
    old.version(2).stores({ sessions: 'id' })
    old.version(3).stores({})
    const exercise = { id: 'a', name: 'Plank', updatedAt: 1 }
    const routine = { id: 'b', name: 'Core', prescriptions: [{ id: 'p' }], updatedAt: 2 }
    const session = { id: 'c', routineId: 'b', exercises: [], updatedAt: 3 }
    await old.open()
    await old.table('exercises').add(exercise)
    await old.table('routines').add(routine)
    await old.table('sessions').add(session)
    old.close()

    await db.open()

    expect(await db.exercises.toArray()).toEqual([exercise])
    expect(await db.routines.toArray()).toEqual([routine])
    expect(await db.sessions.toArray()).toEqual([session])
    expect(await db.plans.toArray()).toEqual([])
    expect(await db.cycles.toArray()).toEqual([])
  })
})
