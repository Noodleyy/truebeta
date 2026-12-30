/* eslint-disable */
// PROTOTYPE for ticket 93, throwaway. A Share link that really works, in a rough format.
import { createExercise, setUsesAddedWeight, type Exercise } from '../data/exercises.ts'
import { db } from '../data/db.ts'
import { isLive } from '../data/live.ts'
import { createRoutine, type Prescription, type Range, type Routine } from '../data/routines.ts'
import type { RoutineColour, RoutineIcon } from '../data/routineLook.ts'

const VERSION = 1
export const LIMIT = 4096
export const DAY = 86_400_000

export interface Shared {
  name: string
  icon: RoutineIcon
  colour: RoutineColour
  /** With ids that only mean something inside the link. */
  exercises: Exercise[]
  prescriptions: Prescription[]
  expires: number
}

type Look = Pick<Routine, 'name' | 'icon' | 'colour' | 'prescriptions'>
type R = [number, number] | 0
const pack = (range?: Range): R => (range ? [range.min, range.max] : 0)
const unpack = (range: R): Range | undefined =>
  range ? { min: range[0], max: range[1] } : undefined

async function pipe(bytes: Uint8Array, through: CompressionStream | DecompressionStream) {
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(through as never)
  return new Uint8Array(await new Response(stream as ReadableStream).arrayBuffer())
}

export async function makeLink(
  routine: Look,
  all: Exercise[],
  expires: number,
  version = VERSION,
): Promise<string> {
  const used = all.filter((e) => routine.prescriptions.some((p) => p.exerciseId === e.id))
  const data = [
    version,
    Math.round(expires / 1000),
    routine.name,
    routine.icon,
    routine.colour,
    used.map((e) => [
      e.name,
      e.measureType === 'reps' ? 0 : 1,
      e.noAddedWeight ? 1 : 0,
      (e.ladder ?? []).map((s) => s.name),
    ]),
    routine.prescriptions.flatMap((p) => {
      const at = used.findIndex((e) => e.id === p.exerciseId)
      if (at < 0) return []
      const e = used[at]!
      const step = (id?: string) => (e.ladder ?? []).findIndex((s) => s.id === id)
      return [
        [
          at,
          pack(p.sets),
          pack(p.amount),
          e.noAddedWeight ? 0 : pack(p.addedWeight),
          pack(p.rest),
          p.tempo ?? 0,
          step(p.step?.from),
          step(p.step?.to),
        ],
      ]
    }),
  ]
  const bytes = await pipe(
    new TextEncoder().encode(JSON.stringify(data)),
    new CompressionStream('deflate-raw'),
  )
  const code = btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')
  return `${location.origin}/shared#${code}`
}

export type Opened = { shared: Shared } | { problem: 'damaged' | 'expired' | 'newer' }

/** Finds the code in a link, or in a whole chat message around it. */
export const codeIn = (text: string) => /\/shared#([\w-]*)/.exec(text)?.[1]

export async function openCode(code: string): Promise<Opened> {
  try {
    const bytes = Uint8Array.from(atob(code.replaceAll('-', '+').replaceAll('_', '/')), (c) =>
      c.codePointAt(0)!,
    )
    const json = new TextDecoder().decode(await pipe(bytes, new DecompressionStream('deflate-raw')))
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const d = JSON.parse(json) as any[]
    if (d[0] > VERSION) return { problem: 'newer' }
    if (d[1] * 1000 < Date.now()) return { problem: 'expired' }
    const stamp = { createdAt: 0, updatedAt: 0, deletedAt: null }
    const exercises: Exercise[] = d[5].map(
      ([name, measure, noWeight, ladder]: [string, number, number, string[]], i: number) => ({
        ...stamp,
        id: `x${i}`,
        name,
        measureType: measure ? 'seconds' : 'reps',
        ...(noWeight && { noAddedWeight: true }),
        ...(ladder.length > 0 && { ladder: ladder.map((s, j) => ({ id: `x${i}s${j}`, name: s })) }),
      }),
    )
    const prescriptions: Prescription[] = d[6].map(
      (
        [at, sets, amount, weight, rest, tempo, from, to]: [
          number,
          R,
          R,
          R,
          R,
          string | 0,
          number,
          number,
        ],
        i: number,
      ) => ({
        id: `p${i}`,
        exerciseId: `x${at}`,
        sets: unpack(sets)!,
        amount: unpack(amount)!,
        ...(weight && { addedWeight: unpack(weight) }),
        ...(rest && { rest: unpack(rest) }),
        ...(tempo && { tempo }),
        ...(from >= 0 && { step: { from: `x${at}s${from}`, to: `x${at}s${to}` } }),
      }),
    )
    const shared = { name: d[2], icon: d[3], colour: d[4], exercises, prescriptions }
    return { shared: { ...shared, expires: d[1] * 1000 } }
  } catch {
    return { problem: 'damaged' }
  }
}

// What adding does, worked out beforehand so that the page can say it (ticket 90).

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

export interface Match {
  theirs: Exercise
  own: Exercise | undefined
  /** What the page has to say about it. */
  notes: string[]
  missing: string[]
}

export function matchExercises(shared: Shared, mine: Exercise[]): Match[] {
  return shared.exercises.map((theirs) => {
    const named = mine.filter((e) => same(e.name, theirs.name))
    const own = named
      .filter((e) => e.measureType === theirs.measureType)
      .sort((a, b) => Number(!!a.archived) - Number(!!b.archived))[0]
    const plans = shared.prescriptions.filter((p) => p.exerciseId === theirs.id)
    const planned = new Set(plans.flatMap((p) => (p.step ? [p.step.from, p.step.to] : [])))
    const ladder = theirs.ladder ?? []
    const notes: string[] = []
    let missing: string[] = []
    if (own) {
      if (own.archived) notes.push('Comes back from Archived')
      if (!own.ladder?.length) {
        missing = ladder.map((s) => s.name)
        if (missing.length > 0) notes.push(`Adds the steps ${missing.join(', ')}`)
      } else {
        missing = ladder
          .filter((s) => planned.has(s.id) && !own.ladder!.some((o) => same(o.name, s.name)))
          .map((s) => s.name)
        if (missing.length > 0)
          notes.push(
            `Adds the step${missing.length > 1 ? 's' : ''} ${missing.map((s) => `“${s}”`).join(' and ')} to your ladder`,
          )
      }
      if (own.noAddedWeight && plans.some((p) => p.addedWeight))
        notes.push('You have added weight off, so its planned weight stays hidden')
    } else if (named[0]) {
      notes.push(
        `You have one in ${named[0].measureType}. This one is in ${theirs.measureType}, so it is added separately`,
      )
    }
    return { theirs, own, notes, missing }
  })
}

export function freeName(name: string, routines: Routine[]) {
  const taken = (each: string) => routines.some((r) => same(r.name, each))
  if (!taken(name)) return name
  let n = 2
  while (taken(`${name} (${n})`)) n++
  return `${name} (${n})`
}

export async function addShared(shared: Shared): Promise<string> {
  const mine = (await db.exercises.toArray()).filter(isLive)
  const routines = (await db.routines.toArray()).filter(isLive)
  const ids = new Map<string, string>()
  for (const { theirs, own, missing } of matchExercises(shared, mine)) {
    const target = own ?? (await createExercise(theirs))
    if (!own && theirs.noAddedWeight) await setUsesAddedWeight(target.id, false)
    ids.set(theirs.id, target.id)
    const theirLadder = theirs.ladder ?? []
    const ladder = [...(own?.ladder ?? [])]
    for (const [i, step] of theirLadder.entries()) {
      if (own && !missing.includes(step.name)) continue
      const before = theirLadder
        .slice(0, i)
        .reverse()
        .map((s) => ladder.findIndex((o) => same(o.name, s.name)))
        .find((at) => at >= 0)
      const after = theirLadder
        .slice(i + 1)
        .map((s) => ladder.findIndex((o) => same(o.name, s.name)))
        .find((at) => at >= 0)
      const at = before === undefined ? (after ?? ladder.length) : before + 1
      ladder.splice(at, 0, { id: crypto.randomUUID(), name: step.name })
    }
    for (const step of theirLadder)
      ids.set(step.id, ladder.find((o) => same(o.name, step.name))?.id ?? '')
    await db.exercises.update(target.id, {
      ...(ladder.length > 0 && { ladder }),
      archived: false,
      updatedAt: Date.now(),
    })
  }
  const name = freeName(shared.name, routines)
  await createRoutine({
    name,
    icon: shared.icon,
    colour: shared.colour,
    prescriptions: shared.prescriptions.map((p) => ({
      ...p,
      id: crypto.randomUUID(),
      exerciseId: ids.get(p.exerciseId)!,
      ...(p.step && { step: { from: ids.get(p.step.from)!, to: ids.get(p.step.to)! } }),
    })),
  })
  return name
}
