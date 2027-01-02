import * as v from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import sample from '../test/fixtures/export-v1.json' with { type: 'json' }
import sampleV2 from '../test/fixtures/export-v2.json' with { type: 'json' }
import sampleV3 from '../test/fixtures/export-v3.json' with { type: 'json' }
import sampleV4 from '../test/fixtures/export-v4.json' with { type: 'json' }
import { db } from './db.ts'
import type { Plan } from './plans.ts'
import {
  ImportError,
  mergeImportFile,
  previewMerge,
  readImportFile,
  replaceWithImportFile,
  upgradeFile,
} from './importFile.ts'

type Sample = typeof sample

const sessionDay = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
}).format(sample.sessions[0]!.startedAt)

const sampleRecords = {
  exercises: sample.exercises,
  routines: sample.routines,
  sessions: sample.sessions,
}

async function everything() {
  return {
    exercises: await db.exercises.toArray(),
    routines: await db.routines.toArray(),
    sessions: await db.sessions.toArray(),
  }
}

/** The sample with one thing changed, as the text of a file. */
function fileText(change: (file: Sample) => void = () => {}) {
  const file = structuredClone(sample)
  change(file)
  return JSON.stringify(file)
}

const merge = (change?: (file: Sample) => void) => mergeImportFile(readImportFile(fileText(change)))

describe('merging the version 1 sample file', () => {
  it('stores every record as it is in the file, timestamps and tombstones too', async () => {
    await merge()

    expect(await everything()).toEqual(sampleRecords)
  })
})

describe('merging the version 2 sample file', () => {
  it('stores the RPE with the rest', async () => {
    await mergeImportFile(readImportFile(JSON.stringify(sampleV2)))

    expect((await everything()).sessions).toEqual(sampleV2.sessions)
  })

  it('refuses an RPE outside 1 to 10, and names the record', () => {
    const file = structuredClone(sampleV2)
    file.sessions[0]!.exercises[0]!.rpe = 11

    expect(() => readImportFile(JSON.stringify(file))).toThrow(
      `Session of ${sessionDay} is not valid: check “exercises.0.rpe”.`,
    )
  })
})

describe('merging the version 3 sample file', () => {
  it('stores which Exercise goes without Added weight', async () => {
    await mergeImportFile(readImportFile(JSON.stringify(sampleV3)))

    expect((await everything()).exercises).toEqual(sampleV3.exercises)
  })

  it('refuses an unknown field in an Exercise', () => {
    const file = structuredClone(sampleV3)
    Object.assign(file.exercises[0]!, { mood: 'good' })

    expect(() => readImportFile(JSON.stringify(file))).toThrow(
      'Exercise “Front lever hold” is not valid: check “mood”.',
    )
  })
})

type SampleV4 = typeof sampleV4

async function allKinds() {
  return {
    ...(await everything()),
    plans: await db.plans.toArray(),
    cycles: await db.cycles.toArray(),
  }
}

const { exercises, routines, sessions, plans, cycles } = sampleV4
const recordsV4 = { exercises, routines, sessions, plans, cycles }

function readV4(change: (file: SampleV4) => void = () => {}) {
  const file = structuredClone(sampleV4)
  change(file)
  return readImportFile(JSON.stringify(file))
}

/** The version 4 sample on this device. */
async function holdV4() {
  await mergeImportFile(readV4())
}

/** Ids come back from the database in their own order. */
const byId = <T extends { id: string }>(list: T[]) =>
  [...list].sort((a, b) => a.id.localeCompare(b.id))

const inOrder = (records: typeof recordsV4) =>
  Object.fromEntries(
    Object.entries(records).map(([kind, list]) => [kind, byId<{ id: string }>(list)]),
  )

describe('merging the version 4 sample file', () => {
  it('stores Plans, Cycles and every new field as they are in the file', async () => {
    await mergeImportFile(readV4())

    expect(inOrder((await allKinds()) as typeof recordsV4)).toEqual(inOrder(recordsV4))
  })

  it('takes the newest version of each Plan and Cycle as a whole', async () => {
    await holdV4()
    const [plan, cycle] = [plans[0]!, cycles[0]!]
    await db.plans.update(plan.id, { name: 'Older name', updatedAt: plan.updatedAt - 1 })
    await db.cycles.update(cycle.id, {
      choice: { id: 'mine', week: 3, at: 1 },
      updatedAt: cycle.updatedAt + 1,
    })

    await mergeImportFile(readV4())

    expect((await db.plans.get(plan.id))!.name).toBe(plan.name)
    expect((await db.cycles.get(cycle.id))!.choice.week).toBe(3)
  })

  it('is put back as a whole by Replace, and what is not in it goes', async () => {
    await holdV4()
    await db.plans.add({ ...(plans[0] as never as Plan), id: 'made-later' })
    await db.cycles.update(cycles[0]!.id, { ended: 'stopped', updatedAt: Date.now() })

    await replaceWithImportFile(readV4())

    expect(inOrder((await allKinds()) as typeof recordsV4)).toEqual(inOrder(recordsV4))
  })
})

describe('what a Plan or Cycle refers to', () => {
  it.each([
    [
      'a Plan to a Routine',
      (file: SampleV4) => (file.plans[0]!.routines[0]!.routineId = 'gone'),
      'Plan “Front lever hypertrophy” uses a Routine that is not in the file.',
    ],
    [
      'a Cycle to a Plan',
      (file: SampleV4) => (file.cycles[0]!.planId = 'gone'),
      'Cycle number 1 belongs to a Plan that is not in the file.',
    ],
  ])('is an error when it is not in the file: %s', (_, change, message) => {
    expect(() => readV4(change)).toThrow(message)
  })

  it('may be a tombstone', () => {
    // The sample's deleted Plan holds its deleted Routine.
    const file = readV4((file) => (file.cycles[0]!.planId = file.plans[1]!.id))

    expect(file.cycles[0]!.planId).toBe(plans[1]!.id)
  })

  it.each(['plans', 'cycles'] as const)('counts a record that is twice in %s', (kind) => {
    expect(() => readV4((file) => file[kind].push(file[kind][0] as never))).toThrow(
      'is in the file twice.',
    )
  })
})

describe('the preview of Plans', () => {
  /** A Plan with 4 Routines and its Cycle, without anything else. */
  const fourRoutines = (file: SampleV4) => {
    const ids = ['r1', 'r2', 'r3', 'r4']
    file.exercises = []
    file.sessions = []
    file.routines = ids.map((id) => ({ ...routines[0]!, id, prescriptions: [] }))
    file.plans = [
      { ...plans[0]!, routines: ids.map((routineId) => ({ routineId, kind: 'skill' })) },
    ]
    file.cycles = [cycles[0]!]
  }

  it('counts a Plan and its Cycles as one', async () => {
    expect(await previewMerge(readV4(fourRoutines))).toEqual({ ...nothing, new: 5 })
  })

  it.each([
    ['changed', (file: SampleV4) => (file.cycles[0]!.updatedAt += 1)],
    ['was added', (file: SampleV4) => file.cycles.push({ ...file.cycles[0]!, id: 'next' })],
  ])('counts a Plan as updated when only a Cycle %s', async (_, change) => {
    await mergeImportFile(readV4(fourRoutines))

    const counts = await previewMerge(
      readV4((file) => {
        fourRoutines(file)
        change(file)
      }),
    )

    expect(counts).toEqual({ ...nothing, updated: 1, unchanged: 4 })
  })

  it('counts a deleted Plan as deleted, whatever happens to its Cycles', async () => {
    await mergeImportFile(readV4(fourRoutines))

    const counts = await previewMerge(
      readV4((file) => {
        fourRoutines(file)
        Object.assign(file.plans[0]!, { deletedAt: 1798000000000, updatedAt: 1798000000000 })
        Object.assign(file.cycles[0]!, { deletedAt: 1798000000000, updatedAt: 1798000000000 })
      }),
    )

    expect(counts).toEqual({ ...nothing, deleted: 1, unchanged: 4 })
  })
})

const nothing = { new: 0, updated: 0, deleted: 0, unchanged: 0 }

const preview = (change?: (file: Sample) => void) => previewMerge(readImportFile(fileText(change)))

/** The sample on this device, with its first Routine as given. */
async function holdSample(routine: Partial<Sample['routines'][number]> = {}) {
  await db.table('exercises').bulkAdd(sample.exercises)
  await db.table('routines').bulkAdd(sample.routines)
  await db.table('sessions').bulkAdd(sample.sessions)
  await db.table('routines').update(sample.routines[0]!.id, routine)
}

const leverDay = () => db.routines.get(sample.routines[0]!.id)
const stored = sample.routines[0]!

describe('which record wins', () => {
  it('takes the one from the file as a whole when it is newer', async () => {
    await holdSample({ name: 'Old name', updatedAt: stored.updatedAt - 1, archived: true })

    await merge()

    expect(await leverDay()).toEqual(stored)
  })

  it.each([
    ['newer', 1],
    ['as new', 0],
  ])('keeps the one on the device when that is %s', async (_, later) => {
    await holdSample({ name: 'Local name', updatedAt: stored.updatedAt + later })

    await merge()

    expect(await leverDay()).toMatchObject({ name: 'Local name' })
  })

  it('lets a deletion in the file win from an older edit', async () => {
    await holdSample({ name: 'Local name', updatedAt: stored.updatedAt - 1 })

    await merge((file) => Object.assign(file.routines[0]!, { deletedAt: stored.updatedAt }))

    expect((await leverDay())!.deletedAt).toBe(stored.updatedAt)
  })

  it('keeps a newer edit over a deletion in the file', async () => {
    await holdSample({ updatedAt: stored.updatedAt + 1 })

    await merge((file) => Object.assign(file.routines[0]!, { deletedAt: stored.updatedAt }))

    expect((await leverDay())!.deletedAt).toBeNull()
  })

  it('keeps the records that are not in the file', async () => {
    await holdSample()

    await merge((file) => Object.assign(file, { routines: [], sessions: [] }))

    expect(await everything()).toEqual(sampleRecords)
  })
})

describe('the preview', () => {
  it('writes nothing', async () => {
    await preview()

    expect(await everything()).toEqual({ exercises: [], routines: [], sessions: [] })
  })

  it('counts the records the device does not know as new, and not the deleted ones', async () => {
    // Three of the eight records in the sample are tombstones: nothing shows of those.
    expect(await preview()).toEqual({ ...nothing, new: 5, unchanged: 3 })
  })

  it('counts the same records as unchanged', async () => {
    await holdSample()

    expect(await preview()).toEqual({ ...nothing, unchanged: 8 })
  })

  it('counts changes and deletions', async () => {
    await holdSample({ updatedAt: stored.updatedAt - 1 })
    await db.table('sessions').update(sample.sessions[0]!.id, { updatedAt: 0 })

    const counts = await preview((file) =>
      Object.assign(file.sessions[0]!, { deletedAt: file.sessions[0]!.updatedAt }),
    )

    expect(counts).toEqual({ ...nothing, updated: 1, deleted: 1, unchanged: 6 })
  })
})

describe('a deleted Exercise that is still used', () => {
  const [lever, pullUp] = sample.exercises
  const deletedAt = 1_797_800_000_000
  const deleting = (file: Sample) =>
    Object.assign(file.exercises[0]!, { deletedAt, updatedAt: deletedAt })

  it('comes back as Archived, with a new updatedAt', async () => {
    const before = Date.now()

    await merge(deleting)

    const back = (await db.exercises.get(lever!.id))!
    expect(back).toMatchObject({ deletedAt: null, archived: true, name: lever!.name })
    expect(back.updatedAt).toBeGreaterThanOrEqual(before)
  })

  it('gets an updatedAt after the deletion, also from a device with a fast clock', async () => {
    const ahead = Date.now() + 86_400_000

    await merge((file) => Object.assign(file.exercises[0]!, { deletedAt: ahead, updatedAt: ahead }))

    expect((await db.exercises.get(lever!.id))!.updatedAt).toBeGreaterThan(ahead)
  })

  it('also when only a Routine or Session on the device uses it', async () => {
    await holdSample()
    const onlyExercise = (file: Sample) => {
      Object.assign(file, { routines: [], sessions: [] })
      Object.assign(file.exercises[1]!, { deletedAt, updatedAt: deletedAt })
    }

    expect(await preview(onlyExercise)).toEqual({ ...nothing, updated: 1, unchanged: 2 })
    await merge(onlyExercise)

    expect((await db.exercises.get(pullUp!.id))!).toMatchObject({
      deletedAt: null,
      archived: true,
    })
  })

  it('stays deleted when nothing live uses it', async () => {
    await merge((file) => {
      deleting(file)
      Object.assign(file, { routines: [], sessions: [] })
      Object.assign(file.exercises[1]!, { deletedAt, updatedAt: deletedAt })
    })

    expect((await db.exercises.get(lever!.id))!.deletedAt).toBe(deletedAt)
    expect((await db.exercises.get(pullUp!.id))!.deletedAt).toBe(deletedAt)
  })
})

const replace = (change?: (file: Sample) => void) =>
  replaceWithImportFile(readImportFile(fileText(change)))

/** A Routine made after the backup, with no tombstone to show for it in the file. */
const later = { ...sample.routines[0]!, id: 'made-later', name: 'Made later' }

describe('replacing all data with a file', () => {
  it('leaves exactly the records of the file, also no newer or extra ones', async () => {
    await holdSample({ name: 'Newer name', updatedAt: stored.updatedAt + 1 })
    await db.table('routines').add(later)

    await replace()

    expect(await everything()).toEqual(sampleRecords)
  })

  it('brings back a record that was deleted by mistake', async () => {
    await holdSample({ deletedAt: stored.updatedAt + 1, updatedAt: stored.updatedAt + 1 })

    await replace()

    expect(await leverDay()).toEqual(stored)
  })

  it('removes the records of a kind that the file has none of', async () => {
    await holdSample()

    await replace((file) => Object.assign(file, { routines: [], sessions: [] }))

    expect(await everything()).toEqual({ ...sampleRecords, routines: [], sessions: [] })
  })

  it('brings back a deleted Exercise that the file still uses, as Archived', async () => {
    const before = Date.now()
    const deletedAt = 1_797_800_000_000

    await replace((file) => Object.assign(file.exercises[0]!, { deletedAt, updatedAt: deletedAt }))

    const back = (await db.exercises.get(sample.exercises[0]!.id))!
    expect(back).toMatchObject({ deletedAt: null, archived: true })
    expect(back.updatedAt).toBeGreaterThanOrEqual(before)
  })

  it('does not bring back an Exercise that only the removed data used', async () => {
    await holdSample()
    const deletedAt = 1_797_800_000_000

    await replace((file) => {
      Object.assign(file, { routines: [], sessions: [] })
      Object.assign(file.exercises[1]!, { deletedAt, updatedAt: deletedAt })
    })

    expect((await db.exercises.get(sample.exercises[1]!.id))!.deletedAt).toBe(deletedAt)
  })

  it('leaves the data as it was when it fails halfway', async () => {
    await holdSample()
    await db.table('routines').add(later)
    const before = await everything()
    vi.spyOn(db.sessions, 'bulkAdd').mockRejectedValueOnce(new Error('broken'))

    await expect(replace()).rejects.toThrow('broken')

    expect(await everything()).toEqual(before)
  })
})

/** What the athlete is told about this text. */
function refusal(text: string) {
  try {
    readImportFile(text)
  } catch (error) {
    if (error instanceof ImportError) return error.message
    throw error
  }
  throw new Error('The file was accepted')
}

const refusalOf = (change: (file: Sample) => void) => refusal(fileText(change))

describe('a file that cannot be imported', () => {
  it.each([
    ['not JSON', 'hello'],
    ['no object', '[1]'],
    ['nothing', 'null'],
    ['from something else', '{ "format": "something-else", "formatVersion": 1 }'],
    ['without a version', '{ "format": "truebeta-export" }'],
  ])('is not a backup when it is %s', (_, text) => {
    expect(refusal(text)).toBe('This file is not a backup made by this app.')
  })

  it('asks to update the app when the format is newer', () => {
    const message = refusalOf((file) => Object.assign(file, { formatVersion: 6, extra: true }))

    expect(message).toBe(
      'This backup comes from a newer version of the app. Update the app first, then open it again.',
    )
  })

  it.each([
    [
      'an unknown field in a Routine',
      (file: Sample) => Object.assign(file.routines[0]!, { mood: 'good' }),
      'Routine “Lever day” is not valid: check “mood”.',
    ],
    [
      'a wrong value deep in a Session',
      (file: Sample) => Object.assign(file.sessions[0]!.exercises[0]!.sets[0]!, { value: -1 }),
      `Session of ${sessionDay} is not valid: check “exercises.0.sets.0.value”.`,
    ],
    [
      'a missing name',
      (file: Sample) => Reflect.deleteProperty(file.exercises[1]!, 'name'),
      'Exercise number 2 is not valid: check “name”.',
    ],
    [
      'a record that is no record',
      (file: Sample) => Object.assign(file.routines, { 1: 'oops' }),
      'Routine number 2 is not valid.',
    ],
    [
      'an unknown field in the file itself',
      (file: Sample) => Object.assign(file, { settings: {} }),
      'The file is not valid: check “settings”.',
    ],
  ])('names the record at fault: %s', (_, change, message) => {
    expect(refusalOf(change)).toBe(message)
  })

  it.each([
    [
      'the export date',
      (file: Sample) => Object.assign(file, { exportedAt: 9e15 }),
      'The file is not valid: check “exportedAt”.',
    ],
    [
      'the start of a Session',
      (file: Sample) => Object.assign(file.sessions[0]!, { startedAt: -9e15 }),
      'Session number 1 is not valid: check “startedAt”.',
    ],
  ])('refuses a time that no date can show: %s', (_, change, message) => {
    expect(refusalOf(change)).toBe(message)
  })

  it.each([
    [
      'a Routine',
      (file: Sample) => file.exercises.splice(1, 1),
      'Routine “Lever day” uses an Exercise that is not in the file.',
    ],
    [
      'a Session',
      (file: Sample) => {
        file.routines.splice(0, 1)
        file.exercises.splice(1, 1)
      },
      `Session of ${sessionDay} uses an Exercise that is not in the file.`,
    ],
  ])('refuses a missing Exercise of %s', (_, change, message) => {
    expect(refusalOf(change)).toBe(message)
  })

  it('accepts a missing Exercise of a deleted record', () => {
    const text = fileText((file) => {
      const deletedAt = 1_797_800_000_000
      Object.assign(file.routines[0]!, { deletedAt })
      Object.assign(file.sessions[0]!, { deletedAt })
      file.exercises.splice(1, 1)
    })

    expect(() => readImportFile(text)).not.toThrow()
  })

  it('refuses a record that is in the file twice', () => {
    const message = refusalOf((file) => file.routines.push(structuredClone(file.routines[0]!)))

    expect(message).toBe('Routine “Lever day” is in the file twice.')
  })
})

describe('an older format version', () => {
  /** As if versions 2 and 3 had followed: each step checks its own version first. */
  const steps = [1, 2].map((version) => ({
    schema: v.looseObject({ formatVersion: v.literal(version) }),
    upgrade: (file: Record<string, unknown>) => ({
      ...file,
      formatVersion: version + 1,
      path: `${(file.path as string | undefined) ?? ''}${version}>`,
    }),
  }))

  it.each([
    [1, '1>2>'],
    [2, '2>'],
    [3, undefined],
  ])('takes version %i up one step at a time', (version, path) => {
    const upgraded = upgradeFile({ formatVersion: version }, steps)

    expect(upgraded).toEqual({ formatVersion: 3, ...(path && { path }) })
  })

  it('is checked against its own version before it is upgraded', () => {
    const strict = [{ ...steps[0]!, schema: v.strictObject({ formatVersion: v.literal(1) }) }]

    expect(() => upgradeFile({ formatVersion: 1, mood: 'good' }, strict)).toThrow(
      'The file is not valid: check “mood”.',
    )
  })
})
