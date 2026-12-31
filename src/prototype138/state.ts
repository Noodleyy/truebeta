/* eslint-disable */
// PROTOTYPE for ticket 138, throwaway. Which variant shows, the settings of the Progress hint, and the test data.
import { useSyncExternalStore } from 'react'
import { db } from '../data/db.ts'
import { useExercises, type Exercise } from '../data/exercises.ts'
import type { Prescription, Range, Routine } from '../data/routines.ts'
import { startSession, useSessions, type Session, type SessionExercise } from '../data/sessions.ts'
import { restAfter, stopRestTimer } from '../data/restTimer.ts'
import {
  added,
  own,
  reset,
  stamp,
  startPlanned,
  train,
  usePrototype as usePlanState,
} from '../prototype136/state.ts'
import { entriesOf, hintFor, type Hint } from './rules.ts'

export type Part = 'log' | 'else' | 'set'
export const partNames: Record<Part, string> = {
  log: 'While logging',
  else: 'Also shown',
  set: 'Setting it',
}
export const variants: Record<Part, Record<string, string>> = {
  log: { A: 'A card', B: 'On the button', C: 'A question first' },
  else: { A: 'In the summary', B: 'Before you start', C: 'In Progress', D: 'Nowhere else' },
  set: { A: 'Three buttons', B: 'A list to pick from', C: 'Folded' },
}

export type Mode = 'near' | 'every' | 'off'
interface State {
  variant: Record<Part, string>
  on: boolean
  /** Per Prescription. */
  modes: Record<string, Mode>
  /** Per Exercise. */
  kg: Record<string, number>
  /** Of a Session exercise on screen: put off, or accepted. Not kept. */
  putOff: Record<string, true>
  accepted: Record<string, Hint>
}
const storeKey = 'prototype-138'
const fresh = (): Omit<State, 'variant'> => ({
  on: true,
  modes: {},
  kg: {},
  putOff: {},
  accepted: {},
})
let state: State = {
  variant: { log: 'A', else: 'A', set: 'A' },
  ...fresh(),
  ...(JSON.parse(localStorage.getItem(storeKey) ?? '{}') as object),
  putOff: {},
  accepted: {},
}
for (const part of Object.keys(variants) as Part[]) {
  const asked = new URLSearchParams(location.search).get(part)?.toUpperCase()
  if (asked && asked in variants[part])
    state = { ...state, variant: { ...state.variant, [part]: asked } }
}
const listeners = new Set<() => void>()
export function set(change: Partial<State>) {
  state = { ...state, ...change }
  localStorage.setItem(storeKey, JSON.stringify(state))
  for (const listener of listeners) listener()
}
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
export const useHints = () => useSyncExternalStore(subscribe, () => state)
export const setVariant = (part: Part, letter: string) =>
  set({ variant: { ...state.variant, [part]: letter } })
export const putOff = (id: string) => set({ putOff: { ...state.putOff, [id]: true } })
export const accept = (id: string, hint: Hint | undefined) => {
  const accepted = { ...state.accepted }
  delete accepted[id]
  if (hint) accepted[id] = hint
  set({ accepted })
}

const defaultKg = 2.5
export const kgOf = (s: State, exerciseId: string) => s.kg[exerciseId] ?? defaultKg

/** Everything the hint needs, from the database and the settings. `undefined` while loading. */
export function useHintRules() {
  const s = useHints()
  const { tags, plans } = usePlanState()
  const sessions = useSessions()
  const exercises = useExercises()
  if (!sessions || !exercises) return undefined
  const isDeload = (id: string) => tags[id]?.deload === true
  /** The hypertrophy workout of "Front lever skill" is there to maintain. */
  const modeOf = (p: Prescription): Mode =>
    s.modes[p.id] ??
    (plans.some(
      (plan) =>
        plan.key === 'skill' &&
        (plan.origin[p.id] === 'vertical' || plan.origin[p.id] === 'horizontal'),
    )
      ? 'every'
      : 'near')
  const entries = (exerciseId: string, amount: Range, before: number) =>
    entriesOf(sessions, isDeload, exerciseId, amount, before)
  const hint = (p: Prescription, before = Infinity) => {
    const exercise = exercises.find((e) => e.id === p.exerciseId)
    if (!s.on || !exercise) return undefined
    const lastDone = Math.max(
      ...sessions
        .filter(
          (each) =>
            each.startedAt < before && each.exercises.some((x) => x.exerciseId === exercise.id),
        )
        .map((each) => each.startedAt),
    )
    const found = hintFor({
      entries: entries(p.exerciseId, p.amount, before),
      exercise,
      amount: p.amount,
      mode: modeOf(p),
      kg: kgOf(s, exercise.id),
      now: Math.min(before, Date.now()),
      lastDone,
    })
    return found && { ...found, exercise }
  }
  return { entries, hint, isDeload, modeOf }
}

/* The test data */

type Kind = 'row' | 'pull' | 'dip' | 'assisted' | 'hold' | 'press' | 'push'
const lever = ['Tuck', 'Advanced tuck', 'One leg', 'Straddle']
const data: Record<
  Kind,
  {
    exercise: Exercise
    range: [number, number]
    /** The oldest first. */
    done: number[][]
    step?: number
    weight?: number
  }
> = {
  row: {
    exercise: own('h-row', 'Front lever row', 'reps', lever, { noAddedWeight: true }),
    range: [8, 12],
    done: [
      [11, 10, 9],
      [12, 11, 10],
      [12, 12, 11],
    ],
    step: 0,
  },
  pull: {
    exercise: own('h-pull', 'Pull-up', 'reps'),
    range: [5, 8],
    done: [
      [7, 6, 6],
      [8, 7, 7],
      [8, 8, 7],
    ],
    weight: 10,
  },
  dip: {
    exercise: own('h-dip', 'Dip', 'reps'),
    range: [8, 12],
    done: [
      [10, 9, 9],
      [12, 10, 10],
      [12, 11, 11],
    ],
  },
  assisted: {
    exercise: own('h-assisted', 'Assisted pull-up', 'reps', [], { noAddedWeight: true }),
    range: [8, 12],
    done: [
      [11, 10, 9],
      [12, 11, 10],
      [12, 12, 10],
    ],
  },
  hold: {
    exercise: own('h-hold', 'Front lever hold', 'seconds', lever, { noAddedWeight: true }),
    range: [3, 10],
    done: [
      [3, 3],
      [3, 2],
      [2, 2],
    ],
    step: 3,
  },
  press: {
    exercise: own('h-press', 'Overhead press', 'reps'),
    range: [6, 10],
    done: [
      [7, 6, 6],
      [6, 5, 5],
      [6, 5, 4],
    ],
    weight: 20,
  },
  push: {
    exercise: own('h-push', 'Push-up', 'reps'),
    range: [8, 12],
    done: [
      [10, 9, 9],
      [11, 10, 9],
      [11, 10, 10],
    ],
  },
}
const planned = (kind: Kind): Prescription => {
  const { exercise, range, done, step } = data[kind]
  const sets = done[0]!.length
  return {
    id: `p-${kind}`,
    exerciseId: exercise.id,
    sets: { min: sets, max: sets },
    amount: { min: range[0], max: range[1] },
    rest: { min: 90, max: 120 },
    ...(step !== undefined && {
      step: { from: `${exercise.id}-${step}`, to: `${exercise.id}-${step}` },
    }),
  }
}
const pastExercise = (kind: Kind, turn: number): SessionExercise => {
  const { exercise, done, step, weight } = data[kind]
  return {
    id: crypto.randomUUID(),
    exerciseId: exercise.id,
    prescriptionId: `p-${kind}`,
    sets: done[turn]!.map((value) => ({ measureType: exercise.measureType, value })),
    ...(step !== undefined && { step: `${exercise.id}-${step}` }),
    ...(weight !== undefined && { addedWeight: weight }),
  }
}

/** "Pull day" with these Exercises, done `days` ago. */
async function pullDay(kinds: Kind[], days = [9, 6, 3]) {
  await reset()
  stopRestTimer()
  set(fresh())
  await db.exercises.bulkPut(kinds.map((kind) => data[kind].exercise))
  const routine: Routine = {
    ...stamp(0),
    id: 'r-day',
    name: 'Pull day',
    icon: 'strength',
    colour: 2,
    prescriptions: kinds.map(planned),
  }
  await db.routines.put(routine)
  let last = ''
  for (const [turn, ago] of days.entries()) {
    const at =
      ago === 0 ? Date.now() - 45 * 60_000 : new Date().setHours(18, 0, 0, 0) - ago * 86_400_000
    last = crypto.randomUUID()
    const session: Session = {
      ...stamp(at),
      id: last,
      startedAt: at,
      note: '',
      routineId: routine.id,
      prescriptions: routine.prescriptions,
      exercises: kinds.map((kind) => pastExercise(kind, turn)),
    }
    await db.sessions.put(session)
  }
  return { routine, last }
}
const logging =
  (...kinds: Kind[]) =>
  async () => {
    const { routine } = await pullDay(kinds)
    return { to: `/sessions/${(await startSession(routine)).id}` }
  }
const everything: Kind[] = ['push', 'row', 'pull', 'dip', 'assisted', 'hold', 'press']

export const situations: Record<
  string,
  { name: string; part: Part; go: () => Promise<{ to: string; state?: unknown }> }
> = {
  step: { name: '1. Go up: a harder step', part: 'log', go: logging('row', 'push') },
  weight: { name: '2. Go up: more weight', part: 'log', go: logging('pull', 'push') },
  first: { name: '3. Go up: the first weight', part: 'log', go: logging('dip', 'push') },
  open: { name: '4. Go up, without saying how', part: 'log', go: logging('assisted', 'push') },
  easier: { name: '5. Go easier: the step before', part: 'log', go: logging('hold', 'push') },
  lighter: { name: '6. Go easier: less weight', part: 'log', go: logging('press', 'push') },
  resting: {
    name: '7. The hint comes while you rest',
    part: 'log',
    go: async () => {
      const { routine } = await pullDay(['push', 'row', 'pull'])
      const session = await startSession(routine)
      const [first] = session.exercises
      first!.sets = [11, 11, 10].map((value) => ({ measureType: 'reps', value }))
      await db.sessions.put(session)
      restAfter(
        { sessionId: session.id, sessionExerciseId: first!.id, set: 2 },
        { min: 90, max: 120 },
      )
      return { to: `/sessions/${session.id}` }
    },
  },
  day: {
    name: '8. A whole workout, with all of these',
    part: 'log',
    go: logging(...everything),
  },
  deload: {
    name: '9. The deload week: no hint',
    part: 'log',
    go: async () => {
      await planUntil(6, 1)
      const routine = (await db.routines.toArray()).find((r) => r.name === 'Hypertrophy 1')!
      return { to: `/sessions/${(await startPlanned(routine)).id}` }
    },
  },
  finished: {
    name: '10. Just finished: the summary',
    part: 'else',
    go: async () => {
      const { last } = await pullDay(everything, [8, 4, 0])
      return { to: `/sessions/${last}/summary`, state: { finished: true } }
    },
  },
  home: {
    name: '11. Home, before you start',
    part: 'else',
    go: async () => (await pullDay(everything), { to: '/' }),
  },
  plan: {
    name: '12. Home, with a plan',
    part: 'else',
    go: async () => (await planUntil(5, 2), { to: '/' }),
  },
  progress: {
    name: '13. Progress',
    part: 'else',
    go: async () => (await pullDay(everything), { to: '/progress' }),
  },
  editor: {
    name: '14. The routine editor',
    part: 'set',
    go: async () => (await pullDay(everything), { to: '/routines/r-day' }),
  },
  settings: {
    name: '15. Settings',
    part: 'set',
    go: async () => (await pullDay(everything), { to: '/settings' }),
  },
}

/** A Plan in this week, where Pull-up and the free hold were near the top every time. */
async function planUntil(week: number, done: number) {
  await reset()
  stopRestTimer()
  set(fresh())
  const plan = await added()
  const last = await train(plan, week, done, [2, 3])
  const sessions = await db.sessions.toArray()
  const names = new Map((await db.exercises.toArray()).map((e) => [e.id, e.name]))
  for (const s of sessions) {
    for (const x of s.exercises) {
      const p = s.prescriptions.find((each) => each.id === x.prescriptionId)
      if (p && ['Pull-up', 'Front lever hold'].includes(names.get(x.exerciseId)!))
        x.sets = x.sets.map((each, i) => each && { ...each, value: p.amount.max - (i > 0 ? 1 : 0) })
    }
  }
  await db.sessions.bulkPut(sessions)
  return last
}
