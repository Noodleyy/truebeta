import { Dexie } from 'dexie'
import { describe, expect, it } from 'vitest'
import { db } from './db.ts'

describe('the database', () => {
  it('gives Routines from before icons and colours one of each', async () => {
    await db.delete()
    const old = new Dexie('training-tracker')
    old.version(1).stores({ exercises: 'id', routines: 'id' })
    old.version(2).stores({ sessions: 'id' })
    await old.open()
    const routine = (id: string, createdAt: number, deletedAt: number | null = null) => ({
      id,
      name: id,
      prescriptions: [],
      createdAt,
      updatedAt: createdAt,
      deletedAt,
    })
    await old
      .table('routines')
      .bulkAdd([routine('newest', 3), routine('oldest', 1), routine('gone', 2, 9)])
    old.close()

    await db.open()

    const byId = new Map((await db.routines.toArray()).map((each) => [each.id, each]))
    // In the order they were made; a deleted one is not in use, so it takes no colour.
    expect(byId.get('oldest')).toMatchObject({ colour: 1, icon: 'strength', updatedAt: 1 })
    expect(byId.get('newest')).toMatchObject({ colour: 2, icon: 'strength', updatedAt: 3 })
    expect(byId.get('gone')).toMatchObject({ icon: 'strength', deletedAt: 9 })
  })
})
