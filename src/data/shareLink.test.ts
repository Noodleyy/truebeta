import { beforeEach, describe, expect, it, vi } from 'vitest'
import sample from '../test/fixtures/share-link-v1.txt?raw'
import sampleOfVersion2 from '../test/fixtures/share-link-v2.txt?raw'
import type { Exercise } from './exercises.ts'
import { routineColours, routineIcons } from './routineLook.ts'
import type { Routine } from './routines.ts'
import { makeShareLink, readShareLink } from './shareLink.ts'

const address = 'https://truebeta.example/shared'
const stamp = { createdAt: 1, updatedAt: 2, deletedAt: null }
/** A Wednesday afternoon, in the sender's time zone. */
const today = new Date(2026, 11, 30, 14)

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(today)
})

const exercise = (id: string, fields: Partial<Exercise> = {}): Exercise => ({
  ...stamp,
  id,
  name: id,
  measureType: 'reps',
  ...fields,
})

const routine = (fields: Partial<Routine> = {}): Routine => ({
  ...stamp,
  id: 'routine-id',
  name: 'Pull day',
  icon: 'power',
  colour: 3,
  prescriptions: [
    { id: 'p', exerciseId: 'Pull-up', sets: { min: 3, max: 4 }, amount: { min: 5, max: 5 } },
  ],
  ...fields,
})

const codeOf = (url: string) => url.slice(url.indexOf('#') + 1)

async function thereAndBack(sent: Routine, exercises: Exercise[]) {
  const { url } = await makeShareLink(address, sent, exercises, 7, today)
  const read = await readShareLink(codeOf(url))
  if (!('shared' in read)) throw new Error(read.problem)
  return read.shared
}

describe('A Share link', () => {
  it('holds the whole Routine, also with emoji and unusual characters', async () => {
    const lever = exercise('lever', {
      name: 'Front lever 🧗 “tuck” _~* \\ é 前',
      measureType: 'seconds',
      ladder: [
        { id: 'a', name: 'Tuck 🐢' },
        { id: 'b', name: 'Straddle' },
        { id: 'c', name: 'Full' },
      ],
    })
    const pullUp = exercise('Pull-up', { noAddedWeight: true })

    const shared = await thereAndBack(
      routine({
        name: 'Pull day 💪 <b>',
        prescriptions: [
          {
            id: '1',
            exerciseId: 'lever',
            sets: { min: 3, max: 3 },
            amount: { min: 8, max: 12 },
            addedWeight: { min: 2.5, max: 5 },
            rest: { min: 90, max: 120 },
            tempo: '3010',
            step: { from: 'b', to: 'a' },
          },
          { id: '2', exerciseId: 'Pull-up', sets: { min: 5, max: 5 }, amount: { min: 1, max: 1 } },
          { id: '3', exerciseId: 'lever', sets: { min: 1, max: 1 }, amount: { min: 4, max: 4 } },
        ],
      }),
      [pullUp, lever],
    )

    expect(shared).toMatchObject({ name: 'Pull day 💪 <b>', icon: 'power', colour: 3 })
    const [first, second, third] = shared.prescriptions
    const its = (id: string | undefined) => shared.exercises.find((each) => each.id === id)!
    const sharedLever = its(first!.exerciseId)
    expect(sharedLever).toMatchObject({ name: lever.name, measureType: 'seconds' })
    expect(sharedLever.noAddedWeight).toBeUndefined()
    expect(sharedLever.ladder!.map((step) => step.name)).toEqual(['Tuck 🐢', 'Straddle', 'Full'])
    expect(first).toMatchObject({
      sets: { min: 3, max: 3 },
      amount: { min: 8, max: 12 },
      addedWeight: { min: 2.5, max: 5 },
      rest: { min: 90, max: 120 },
      tempo: '3010',
      step: { from: sharedLever.ladder![0]!.id, to: sharedLever.ladder![1]!.id },
    })
    expect(its(second!.exerciseId)).toMatchObject({ name: 'Pull-up', noAddedWeight: true })
    expect(third!.exerciseId).toBe(first!.exerciseId)
    expect(shared.exercises).toHaveLength(2)
  })

  it('takes every icon and Routine colour that the app has', async () => {
    for (const icon of routineIcons) {
      for (const colour of routineColours) {
        const sent = routine({ icon, colour })
        expect(await thereAndBack(sent, [exercise('Pull-up')])).toMatchObject({ icon, colour })
      }
    }
  })

  it('leaves behind what the athlete does not see in the Routine', async () => {
    const shared = await thereAndBack(
      routine({
        archived: true,
        prescriptions: [
          {
            id: 'secret-prescription',
            exerciseId: 'secret-exercise',
            sets: { min: 1, max: 1 },
            amount: { min: 1, max: 1 },
            addedWeight: { min: 10, max: 10 },
            step: { from: 'gone', to: 'secret-step' },
          },
          {
            id: 'orphan',
            exerciseId: 'deleted-exercise',
            sets: { min: 9, max: 9 },
            amount: { min: 9, max: 9 },
          },
        ],
      }),
      [
        exercise('secret-exercise', {
          name: 'Dips',
          archived: true,
          noAddedWeight: true,
          ladder: [{ id: 'secret-step', name: 'Band' }],
        }),
        exercise('unused'),
      ],
    )

    const all = JSON.stringify(shared)
    for (const secret of ['secret', 'routine-id', 'orphan', 'unused', 'archived', 'createdAt']) {
      expect(all).not.toContain(secret)
    }
    expect(shared.exercises).toHaveLength(1)
    expect(shared.prescriptions).toHaveLength(1)
    expect(shared.prescriptions[0]!.addedWeight).toBeUndefined()
    // One end of the range is left, so that one is the step.
    const rung = shared.exercises[0]!.ladder![0]!.id
    expect(shared.prescriptions[0]!.step).toEqual({ from: rung, to: rung })
  })

  it('holds the seconds of tensing and relaxing, and nothing else of the pancake', async () => {
    const sent = routine({
      prescriptions: [
        {
          id: 'p',
          exerciseId: 'Pull-up',
          sets: { min: 2, max: 2 },
          amount: { min: 8, max: 12 },
          laterSets: [{ min: 3, max: 3 }],
          category: 'vertical-pull',
          progressHint: 'deeperFirst',
          tensing: { tense: 5, relax: 5 },
          stepChosenAt: 1,
          addedWeightChosenAt: 2,
        },
      ],
      pancake: { rhythm: 5, putAway: { level: 2, measuredAt: 1 } },
    })

    const { url } = await makeShareLink(
      address,
      sent,
      [exercise('Pull-up', { weightIncrement: 1.25, stretch: 'tailors-pose' })],
      7,
      today,
    )
    const read = await readShareLink(codeOf(url))

    expect(codeOf(url).startsWith('2-')).toBe(true)
    expect(read).toEqual({
      shared: {
        name: 'Pull day',
        icon: 'power',
        colour: 3,
        exercises: [{ id: 'e0', name: 'Pull-up', measureType: 'reps' }],
        prescriptions: [
          {
            id: 'p0',
            exerciseId: 'e0',
            sets: { min: 2, max: 2 },
            amount: { min: 8, max: 12 },
            tensing: { tense: 5, relax: 5 },
          },
        ],
      },
    })
  })

  it('leaves a step out that is no longer on the ladder', async () => {
    const shared = await thereAndBack(
      routine({
        prescriptions: [
          {
            id: 'p',
            exerciseId: 'Pull-up',
            sets: { min: 1, max: 1 },
            amount: { min: 1, max: 1 },
            step: { from: 'gone', to: 'gone' },
          },
        ],
      }),
      [exercise('Pull-up')],
    )

    expect(shared.prescriptions[0]!.step).toBeUndefined()
  })

  it('is a link to the given address, with characters that chat apps leave alone', async () => {
    for (const name of ['a', 'ab', 'abc', 'Pull day', 'Legs 🦵', 'x'.repeat(500)]) {
      const { url } = await makeShareLink(
        address,
        routine({ name }),
        [exercise('Pull-up')],
        7,
        today,
      )

      expect(url.startsWith(`${address}#2-`)).toBe(true)
      expect(codeOf(url)).toMatch(/^2-[A-Za-z0-9.-]+z$/)
    }
  })
})

describe('The last day of a Share link', () => {
  const lastDays = [
    [1, new Date(2026, 11, 31)],
    [7, new Date(2027, 0, 6)],
    [30, new Date(2027, 0, 29)],
  ] as const

  it.each(lastDays)('of %i days is told, and counts in full', async (days, day) => {
    const { url, lastDay } = await makeShareLink(
      address,
      routine(),
      [exercise('Pull-up')],
      days,
      today,
    )
    expect(new Date(lastDay).toDateString()).toBe(day.toDateString())

    vi.setSystemTime(new Date(day.getFullYear(), day.getMonth(), day.getDate(), 23, 59, 59, 999))
    expect(await readShareLink(codeOf(url))).toHaveProperty('shared')

    vi.setSystemTime(new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1))
    expect(await readShareLink(codeOf(url))).toEqual({ problem: 'expired' })
  })
})

/** A code around anything, as a link that was tampered with could hold. */
async function codeFor(payload: unknown, version = 2) {
  const stream = new CompressionStream('deflate')
  const writer = stream.writable.getWriter()
  void writer.write(new TextEncoder().encode(JSON.stringify(payload)))
  void writer.close()
  const bytes = new Uint8Array(await new Response(stream.readable).arrayBuffer())
  const base64 = btoa(String.fromCharCode(...bytes))
  return `${version}-${base64.replaceAll('+', '-').replaceAll('/', '.').replaceAll('=', '')}z`
}

describe('A link from a newer version', () => {
  it.each(['3-', '3-eJwz', '4-something_else entirely~*', '10-eJwz.'])(
    'is recognised by the number in front, as %j',
    async (code) => {
      expect(await readShareLink(code)).toEqual({ problem: 'newer' })
    },
  )
})

describe('A link that is not whole', () => {
  const damaged = { problem: 'damaged' }
  const made = async () =>
    codeOf((await makeShareLink(address, routine(), [exercise('Pull-up')], 7, today)).url)

  it('is damaged when it was cut off anywhere', async () => {
    const code = await made()

    // One short of the whole code, which a closing letter would make whole again.
    for (let length = 0; length < code.length - 1; length++) {
      const cut = code.slice(0, length)
      expect(await readShareLink(cut), cut).toEqual(damaged)
      // Also when the cut happens to end in the closing letter.
      expect(await readShareLink(`${cut}z`), `${cut}z`).toEqual(damaged)
    }
  })

  it('is never read as another Routine after a change', async () => {
    const code = await made()
    const whole = await readShareLink(code)

    for (let at = 0; at < code.length; at++) {
      const other = code[at] === 'A' ? 'B' : 'A'
      const read = await readShareLink(code.slice(0, at) + other + code.slice(at + 1))
      // The last characters can hold bits that no byte uses, so that nothing changes.
      expect([damaged, whole]).toContainEqual(read)
    }
  })

  it.each([
    '',
    'z',
    '1-z',
    'nonsense',
    '1-nonsense!z',
    '1-AAAAz',
    '2-AAAAz',
    '0-eJwz',
    'v2-eJwz',
    '😀',
  ])('is damaged as %j', async (code) => {
    expect(await readShareLink(code)).toEqual(damaged)
  })

  const later = 4_000_000_000
  const exercises = [['Pull-up', 0, 0, ['Band', 'Full']]]
  const prescription = [0, [3, 3], [5, 5], 0, 0, 0, -1, -1]
  const payload = (changed: Partial<Record<number, unknown>> = {}) =>
    [later, 'Pull day', 'power', 1, exercises, [prescription]].map((each, at) =>
      at in changed ? changed[at] : each,
    )
  const withPrescription = (at: number, value: unknown) =>
    payload({ 5: [prescription.map((each, index) => (index === at ? value : each))] })

  it('reads a well formed one, which the nonsense below starts from', async () => {
    expect(await readShareLink(await codeFor(payload()))).toHaveProperty('shared')
  })

  it.each([1, 2])('reads a tempo in version %i', async (version) => {
    const code = await codeFor(withPrescription(5, '3010'), version)

    expect(await readShareLink(code)).toHaveProperty('shared')
  })

  it('has no tensing and relaxing in version 1', async () => {
    expect(await readShareLink(await codeFor(withPrescription(5, [5, 5]), 1))).toEqual(damaged)
  })

  it.each([
    ['no list', { name: 'Pull day' }],
    ['no time of tensing', withPrescription(5, [0, 5])],
    ['too long a time of relaxing', withPrescription(5, [5, 61])],
    ['half a second of tensing', withPrescription(5, [2.5, 5])],
    ['one number of the two', withPrescription(5, [5])],
    ['a field too few', payload().slice(0, 5)],
    ['a field too many', [...payload(), 1]],
    ['no expiry', payload({ 0: null })],
    ['an empty name', payload({ 1: '' })],
    ['an unknown icon', payload({ 2: 'skull' })],
    ['an unknown colour', payload({ 3: 7 })],
    ['an unknown Measure type', payload({ 4: [['Pull-up', 2, 0, []]] })],
    ['an Exercise without a name', payload({ 4: [['', 0, 0, []]] })],
    ['a step without a name', payload({ 4: [['Pull-up', 0, 0, ['']]] })],
    ['no Exercises', payload({ 4: [], 5: [] })],
    ['no Prescriptions', payload({ 5: [] })],
    ['an index that points nowhere', withPrescription(0, 1)],
    ['sets left out', withPrescription(1, 0)],
    ['a range below its start', withPrescription(2, [5, 4])],
    ['a negative Added weight', withPrescription(3, [-1, 1])],
    ['a tempo of three digits', withPrescription(5, '301')],
    ['a step off the ladder', withPrescription(6, 2)],
    ['a range of steps without its end', withPrescription(6, 0)],
    ['a range of steps upside down', payload({ 5: [[0, [3, 3], [5, 5], 0, 0, 0, 1, 0]] })],
  ])('is damaged with %s', async (_, nonsense) => {
    expect(await readShareLink(await codeFor(nonsense))).toEqual(damaged)
  })
})

describe('The sample link of version 1', () => {
  // Links that are out there. Changing the format means a new version with its own sample.
  it('still opens', async () => {
    vi.setSystemTime(new Date(2026, 11, 30))

    const read = await readShareLink(codeOf(sample.trim()))

    expect(read).toEqual({
      shared: {
        name: 'Pull day',
        icon: 'climbing',
        colour: 2,
        exercises: [
          {
            id: 'e0',
            name: 'Front lever',
            measureType: 'seconds',
            ladder: [
              { id: 'e0s0', name: 'Tuck' },
              { id: 'e0s1', name: 'Straddle' },
            ],
          },
          { id: 'e1', name: 'Pull-up 🧗', measureType: 'reps', noAddedWeight: true },
        ],
        prescriptions: [
          {
            id: 'p0',
            exerciseId: 'e0',
            sets: { min: 3, max: 3 },
            amount: { min: 10, max: 15 },
            addedWeight: { min: 2.5, max: 2.5 },
            rest: { min: 90, max: 120 },
            step: { from: 'e0s0', to: 'e0s1' },
          },
          {
            id: 'p1',
            exerciseId: 'e1',
            sets: { min: 3, max: 4 },
            amount: { min: 5, max: 8 },
            tempo: '3010',
          },
        ],
      },
    })
  })
})

describe('The sample link of version 2', () => {
  it('still opens', async () => {
    vi.setSystemTime(new Date(2026, 11, 30))

    const read = await readShareLink(codeOf(sampleOfVersion2.trim()))

    expect(read).toEqual({
      shared: {
        name: 'Pancake',
        icon: 'flexibility',
        colour: 4,
        exercises: [
          { id: 'e0', name: 'Standing pancake hang', measureType: 'reps' },
          {
            id: 'e1',
            name: 'Pancake good morning',
            measureType: 'reps',
            ladder: [
              { id: 'e1s0', name: 'Hips raised' },
              { id: 'e1s1', name: 'On the floor' },
            ],
          },
        ],
        prescriptions: [
          {
            id: 'p0',
            exerciseId: 'e0',
            sets: { min: 2, max: 3 },
            amount: { min: 3, max: 6 },
            rest: { min: 90, max: 90 },
            tensing: { tense: 5, relax: 5 },
          },
          {
            id: 'p1',
            exerciseId: 'e1',
            sets: { min: 3, max: 4 },
            amount: { min: 6, max: 12 },
            addedWeight: { min: 5, max: 10 },
            tempo: '3220',
            step: { from: 'e1s1', to: 'e1s1' },
          },
        ],
      },
    })
  })
})
