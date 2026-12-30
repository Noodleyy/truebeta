/* eslint-disable */
// PROTOTYPE for ticket 93, throwaway. Which variant shows, and the demo data.
import { useSyncExternalStore } from 'react'
import { db } from '../data/db.ts'
import type { Exercise } from '../data/exercises.ts'
import type { Prescription, Routine } from '../data/routines.ts'
import { DAY, makeLink } from './link.ts'

export type Part = 'share' | 'motion' | 'receive' | 'paste'
export const variants: Record<Part, Record<string, string>> = {
  share: {
    A: 'Sheet from the editor',
    B: 'Page with a preview',
    C: 'One tap on Home',
    D: 'Unfolds, pushes down',
    E: 'Grows out of the button',
  },
  motion: { '1': 'Calm', '2': 'Springy', '3': 'Spreads from the button' },
  receive: { A: 'Plain list', B: 'New and yours apart', C: 'Cover first' },
  paste: { A: 'Button on Home', B: 'Inside New routine', C: 'Row in Settings' },
}

const key = 'prototype-93-round-2'
type State = Record<Part, string> & { ios: boolean; slow: boolean }
const start: State = {
  share: 'D',
  motion: '1',
  receive: 'A',
  paste: 'A',
  ios: false,
  slow: false,
}
let state: State = { ...start, ...(JSON.parse(localStorage.getItem(key) ?? '{}') as object) }
for (const part of ['share', 'motion', 'receive', 'paste'] as const) {
  const asked = new URLSearchParams(location.search).get(part)?.toUpperCase()
  if (asked && asked in variants[part]) state = { ...state, [part]: asked }
}
const listeners = new Set<() => void>()
export function setState(change: Partial<State>) {
  state = { ...state, ...change }
  localStorage.setItem(key, JSON.stringify(state))
  for (const listener of listeners) listener()
}
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
export const usePrototype = () => useSyncExternalStore(subscribe, () => state)

const now = () => ({ createdAt: Date.now(), updatedAt: Date.now(), deletedAt: null })
let made = 0
const exercise = (
  id: string,
  name: string,
  measureType: 'reps' | 'seconds',
  ladder: string[] = [],
  more: Partial<Exercise> = {},
): Exercise => ({
  ...now(),
  id,
  name,
  measureType,
  ...(ladder.length > 0 && { ladder: ladder.map((s, i) => ({ id: `${id}-${i}`, name: s })) }),
  ...more,
})
const plan = (
  exerciseId: string,
  sets: number,
  min: number,
  max = min,
  more: Partial<Prescription> = {},
): Prescription => ({
  id: `plan-${made++}`,
  exerciseId,
  sets: { min: sets, max: sets },
  amount: { min, max },
  ...more,
})
const rest = (min: number, max = min) => ({ rest: { min, max } })

const lever = ['Tuck', 'Advanced tuck', 'One leg', 'Straddle', 'Full']
// What a friend sends: their Exercises, some of which the athlete has too.
const friendExercises = [
  exercise('f1', 'Pull-up', 'reps'),
  exercise('f2', 'Front lever', 'seconds', lever),
  exercise('f3', 'Hanging leg raise', 'reps', ['Knees', 'Straight legs', 'Toes to bar']),
  exercise('f4', 'Dead hang', 'seconds', ['20 mm', '15 mm', '10 mm']),
  exercise('f5', 'Face pull', 'reps'),
  exercise('f6', 'Plank', 'seconds', [], { noAddedWeight: true }),
]
const friendRoutine = {
  name: 'Pull day',
  icon: 'strength' as const,
  colour: 5 as const,
  prescriptions: [
    plan('f1', 4, 5, 6, { addedWeight: { min: 10, max: 15 }, ...rest(120, 180), tempo: '2010' }),
    plan('f2', 4, 8, 12, { step: { from: 'f2-1', to: 'f2-2' }, ...rest(120) }),
    plan('f4', 5, 10, 10, { step: { from: 'f4-0', to: 'f4-0' }, ...rest(180) }),
    plan('f3', 3, 8, 10, { step: { from: 'f3-1', to: 'f3-1' }, ...rest(90) }),
    plan('f5', 3, 12, 15, { addedWeight: { min: 12.5, max: 12.5 }, ...rest(60) }),
    plan('f6', 3, 45, 60, rest(60)),
  ],
}

async function fill(
  exercises: Exercise[],
  routines: Omit<Routine, 'createdAt' | 'updatedAt' | 'deletedAt'>[],
) {
  await Promise.all([db.exercises.clear(), db.routines.clear(), db.sessions.clear()])
  await db.exercises.bulkPut(exercises)
  await db.routines.bulkPut(routines.map((r, i) => ({ ...r, ...now(), createdAt: Date.now() + i })))
}

/** The athlete's own data. */
export const seedOwn = (withPullDay = false) => {
  const mine = [
    exercise('m1', 'Pull-up', 'reps'),
    exercise('m2', 'Front lever', 'seconds', ['Tuck', 'One leg', 'Full']),
    exercise('m3', 'Dead hang', 'seconds', [], { archived: true }),
    exercise('m4', 'Plank', 'reps'),
    exercise('m5', 'Face pull', 'reps', [], { noAddedWeight: true }),
    exercise('m6', 'Pancake stretch', 'seconds', ['Elevated', 'Flat'], { noAddedWeight: true }),
    exercise('m7', 'Push-up', 'reps', ['Knees', 'Full', 'Ring']),
  ]
  return fill(mine, [
    {
      id: 'r-push',
      name: 'Push and core',
      icon: 'power',
      colour: 1,
      prescriptions: [
        plan('m7', 3, 8, 12, { step: { from: 'm7-1', to: 'm7-2' }, ...rest(90) }),
        plan('m2', 4, 6, 10, { step: { from: 'm2-0', to: 'm2-0' }, ...rest(120) }),
        plan('m1', 3, 5, 5, { addedWeight: { min: 7.5, max: 7.5 }, ...rest(120) }),
      ],
    },
    {
      id: 'r-flex',
      name: 'Evening stretch',
      icon: 'flexibility',
      colour: 3,
      prescriptions: [plan('m6', 3, 60, 90, { step: { from: 'm6-0', to: 'm6-1' }, ...rest(30) })],
    },
    { id: 'r-empty', name: 'Still empty', icon: 'climbing', colour: 2, prescriptions: [] },
    ...(withPullDay
      ? [
          {
            id: 'r-pull',
            name: 'Pull day',
            icon: 'strength' as const,
            colour: 5 as const,
            prescriptions: [plan('m1', 5, 5)],
          },
        ]
      : []),
  ])
}

export async function seedTooBig() {
  await seedOwn()
  const random = (n: number) =>
    Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => (b % 36).toString(36)).join('')
  const big = Array.from({ length: 30 }, (_, i) =>
    exercise(`b${i}`, `Exercise ${random(40)}`, 'reps', [random(40), random(40), random(40)]),
  )
  await db.exercises.bulkPut(big)
  await db.routines.put({
    ...now(),
    id: 'r-big',
    name: 'Everything at once',
    icon: 'endurance',
    colour: 6,
    prescriptions: big.map((e) => plan(e.id, 3, 10)),
  })
}

const code = (link: string) => link.slice(link.indexOf('#'))
const friendLink = (days: number, version?: number) =>
  makeLink(friendRoutine, friendExercises, Date.now() + days * DAY, version)

/** Each gives the path to go to. */
export const situations: Record<string, () => Promise<string>> = {
  'Home, with my own routines': async () => (await seedOwn(), '/'),
  'Edit a routine': async () => (await seedOwn(), '/routines/r-push'),
  'Routine too big for a link': async () => (await seedTooBig(), '/routines/r-big'),
  'Routine without exercises': async () => (await seedOwn(), '/routines/r-empty'),
  'Receive: I have some of it': async () => (
    await seedOwn(),
    `/shared${code(await friendLink(7))}`
  ),
  'Receive: I have a “Pull day” too': async () => (
    await seedOwn(true),
    `/shared${code(await friendLink(7))}`
  ),
  'Receive: never used TrueBeta': async () => (
    await fill([], []),
    `/shared${code(await friendLink(7))}`
  ),
  'Receive: first time, on iPhone': async () => (
    await fill([], []),
    setState({ ios: true }),
    `/shared${code(await friendLink(7))}`
  ),
  'Link expired': async () => (await seedOwn(), `/shared${code(await friendLink(-1))}`),
  'Link damaged': async () => (await seedOwn(), `/shared${code(await friendLink(7)).slice(0, 90)}`),
  'Link from a newer version': async () => (
    await seedOwn(),
    `/shared${code(await friendLink(7, 9))}`
  ),
}
/** To paste by hand. */
export const copyFriendLink = async () =>
  navigator.clipboard.writeText(`Try my pull day! ${await friendLink(7)}`)
