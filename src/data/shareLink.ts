// The Share link's format, versions 1 and 2 (docs/share-link.md, ADR 0008). It is not the Export file's.
// Screens get a finished link, a Shared Routine or a reason, and never see the format.
import * as v from 'valibot'
import type { Exercise } from './exercises.ts'
import { stepEnds } from './ladder.ts'
import type { Prescription, Range, Routine } from './routines.ts'

export const shareDurations = [1, 7, 30] as const

/** How many days after today a Share link still works. */
export type ShareDuration = (typeof shareDurations)[number]

/** One Exercise of a Shared Routine. Its ids only mean something within that Shared Routine. */
export type SharedExercise = Pick<
  Exercise,
  'id' | 'name' | 'measureType' | 'ladder' | 'noAddedWeight'
>

export type SharedRoutine = Pick<Routine, 'name' | 'icon' | 'colour' | 'prescriptions'> & {
  exercises: SharedExercise[]
}

export interface ShareLink {
  url: string
  /** A moment on the last day on which it works. */
  lastDay: number
  /** Longer than chat apps pass on, so not to be sent. */
  tooLong: boolean
}

/** Characters, address included: what WhatsApp passes on. */
const maxLength = 4096

// The version stands in front, not compressed. A letter ends the code, so that no punctuation mark
// does: chat apps leave that out of a link. `.` stands for base64url's `_`, which Telegram can take
// for formatting.
// Version 2 added the seconds of tensing and relaxing. Every new link is of it; version 1 is still
// read.
const version = 2
const end = 'z'

async function transform(bytes: Uint8Array, stream: CompressionStream | DecompressionStream) {
  const writer = stream.writable.getWriter()
  // A failure shows on the reading side.
  const ignore = () => {}
  writer.write(bytes as Uint8Array<ArrayBuffer>).catch(ignore)
  writer.close().catch(ignore)
  return new Uint8Array(await new Response(stream.readable).arrayBuffer())
}

function toCode(bytes: Uint8Array) {
  const base64 = btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''))
  return base64.replaceAll('+', '-').replaceAll('/', '.').replaceAll('=', '')
}

function fromCode(code: string) {
  const base64 = code.replaceAll('-', '+').replaceAll('.', '/')
  return Uint8Array.from(atob(base64), (character) => character.charCodeAt(0))
}

/** A range, or 0 where it is left out. */
const pack = (range: Range | undefined) => (range ? [range.min, range.max] : 0)

/** What goes along: what the athlete sees in the Routine, and nothing else. */
function packRoutine(routine: Routine, exercises: Exercise[], expires: number) {
  const used: Exercise[] = []
  const prescriptions = routine.prescriptions.flatMap((each) => {
    const exercise = exercises.find((candidate) => candidate.id === each.exerciseId)
    if (!exercise) return []
    if (!used.includes(exercise)) used.push(exercise)
    const ladder = exercise.ladder ?? []
    const ends = stepEnds(ladder, each.step)
    const rung = (step = ends[0]) => (step ? ladder.indexOf(step) : -1)
    return [
      [
        used.indexOf(exercise),
        pack(each.sets),
        pack(each.amount),
        pack(exercise.noAddedWeight ? undefined : each.addedWeight),
        pack(each.rest),
        each.tensing ? [each.tensing.tense, each.tensing.relax] : (each.tempo ?? 0),
        rung(),
        rung(ends.at(-1)),
      ],
    ]
  })
  return [
    expires,
    routine.name,
    routine.icon,
    routine.colour,
    used.map((exercise) => [
      exercise.name,
      exercise.measureType === 'seconds' ? 1 : 0,
      exercise.noAddedWeight ? 1 : 0,
      (exercise.ladder ?? []).map((step) => step.name),
    ]),
    prescriptions,
  ]
}

/**
 * `address` is that of the page that opens it. The link works up to and including the day that is
 * `days` after `today`, in the sender's time zone.
 */
export async function makeShareLink(
  address: string,
  routine: Routine,
  exercises: Exercise[],
  days: ShareDuration,
  today: Date,
): Promise<ShareLink> {
  // The first moment at which it no longer works, in epoch seconds.
  const expires =
    new Date(today.getFullYear(), today.getMonth(), today.getDate() + days + 1).getTime() / 1000
  const json = JSON.stringify(packRoutine(routine, exercises, expires))
  const bytes = await transform(new TextEncoder().encode(json), new CompressionStream('deflate'))
  const url = `${address}#${version}-${toCode(bytes)}${end}`
  return { url, lastDay: expires * 1000 - 1, tooLong: url.length > maxLength }
}

// Reading is strict, with the bounds of the Export file for the values.
const name = v.pipe(v.string(), v.minLength(1))
const amount = v.pipe(v.number(), v.finite(), v.minValue(0))
const range = v.pipe(
  v.strictTuple([amount, amount]),
  v.check(([min, max]) => min <= max),
  v.transform(([min, max]) => ({ min, max })),
)
const optionalRange = v.union([v.literal(0), range])
const flag = v.picklist([0, 1])
// Written out, not taken from the app: a new choice there must not widen this version unnoticed. The
// test of every choice fails until the format follows.
const icon = v.picklist(['power', 'strength', 'flexibility', 'endurance', 'climbing', 'favourite'])
const colour = v.picklist([1, 2, 3, 4, 5, 6])
/** A place in a list, or -1 for none. */
const rung = v.pipe(v.number(), v.safeInteger(), v.minValue(-1))

const tempo = v.union([v.literal(0), v.pipe(v.string(), v.regex(/^\d{4}$/))])
const seconds = v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(60))
/** A tempo, or from version 2 the seconds of tensing and of relaxing in its place. */
const tempoOrTensing = v.union([tempo, v.strictTuple([seconds, seconds])])

const payloadWith = <T extends typeof tempo | typeof tempoOrTensing>(inPlaceOfTempo: T) =>
  v.strictTuple([
    v.pipe(v.number(), v.safeInteger(), v.minValue(0), v.maxValue(8.64e12)),
    name,
    icon,
    colour,
    v.array(v.strictTuple([name, flag, flag, v.array(name)])),
    v.pipe(
      v.array(
        v.strictTuple([
          v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
          range,
          range,
          optionalRange,
          optionalRange,
          inPlaceOfTempo,
          rung,
          rung,
        ]),
      ),
      v.minLength(1),
    ),
  ])

const payloadOfVersion1 = payloadWith(tempo)
const payloadOfVersion2 = payloadWith(tempoOrTensing)
type Payload = v.InferOutput<typeof payloadOfVersion2>

/** Throws when anything is missing or out of bounds: nothing half-read is ever shown. */
function unpack(data: unknown, payload: v.GenericSchema<unknown, Payload>) {
  const [expires, routineName, icon, colour, packed, plans] = v.parse(payload, data)
  const exercises = packed.map(([exerciseName, seconds, noAddedWeight, steps], index) => {
    const id = `e${index}`
    const exercise: SharedExercise = {
      id,
      name: exerciseName,
      measureType: seconds ? 'seconds' : 'reps',
    }
    if (noAddedWeight) exercise.noAddedWeight = true
    if (steps.length > 0) {
      exercise.ladder = steps.map((step, at) => ({ id: `${id}s${at}`, name: step }))
    }
    return exercise
  })
  const prescriptions = plans.map(
    ([at, sets, amounts, addedWeight, rest, tempoOrPair, from, to], index) => {
      const exercise = exercises[at]
      if (!exercise) throw new Error('No such Exercise')
      const prescription: Prescription = {
        id: `p${index}`,
        exerciseId: exercise.id,
        sets,
        amount: amounts,
      }
      if (addedWeight) prescription.addedWeight = addedWeight
      if (rest) prescription.rest = rest
      if (Array.isArray(tempoOrPair)) {
        prescription.tensing = { tense: tempoOrPair[0], relax: tempoOrPair[1] }
      } else if (tempoOrPair) prescription.tempo = tempoOrPair
      if (from !== -1 || to !== -1) {
        const first = exercise.ladder?.[from]
        const last = exercise.ladder?.[to]
        if (!first || !last || from > to) throw new Error('No such range of steps')
        prescription.step = { from: first.id, to: last.id }
      }
      return prescription
    },
  )
  const shared: SharedRoutine = {
    name: routineName,
    icon,
    colour,
    exercises,
    prescriptions,
  }
  return { expires, shared }
}

export type OpenedLink = { shared: SharedRoutine } | { problem: 'newer' | 'damaged' | 'expired' }

/** `code` is what stands after the `#` of a Share link. */
export async function readShareLink(code: string): Promise<OpenedLink> {
  // Any later version, whatever stands behind its number.
  const number = /^(\d+)-/.exec(code)?.[1]
  if (Number(number) > version) return { problem: 'newer' }
  let opened
  try {
    if (!number || Number(number) < 1 || !code.endsWith(end)) throw new Error('Not whole')
    const bytes = await transform(
      fromCode(code.slice(number.length + 1, -end.length)),
      new DecompressionStream('deflate'),
    )
    opened = unpack(
      JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)),
      // A payload of version 1 is one of version 2 as well, but not the other way round.
      Number(number) === 1 ? payloadOfVersion1 : payloadOfVersion2,
    )
  } catch {
    return { problem: 'damaged' }
  }
  // By the receiver's clock. An expired link shows nothing of its contents.
  if (Date.now() >= opened.expires * 1000) return { problem: 'expired' }
  return { shared: opened.shared }
}

/**
 * The code of the first Share link in a text, such as a whole chat message. It goes by the path and
 * the code, not by the host: the app may have more than one address. It does not say that the code
 * can be read.
 */
export function findShareCode(text: string): string | undefined {
  // A version number and the characters of a code, without the punctuation around the link.
  return /\/shared\/?(?:\?[^\s#]*)?#(\d+-[A-Za-z0-9.-]*[A-Za-z0-9])/.exec(text)?.[1]
}
