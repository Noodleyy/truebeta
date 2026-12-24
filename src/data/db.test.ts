import { Dexie } from 'dexie'
import { describe, expect, it } from 'vitest'
import { db } from './db.ts'

describe('the database', () => {
  it('gains Sessions without losing what version 1 held', async () => {
    await db.delete()
    const old = new Dexie('training-tracker')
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
