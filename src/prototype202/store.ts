// PROTOTYPE for ticket 202, throwaway. Measurements, the workout and the suggestion. All in memory.
import { useSyncExternalStore } from 'react'
import type { Facing, Points } from '../prototype194/geometry.ts'
import type { Photo } from '../prototype194/photo.ts'
import {
  change,
  fillIn,
  forget,
  optionWith,
  reset,
  type PartId,
  type Plan,
} from '../prototype206/plan.ts'
import { setOptions, startSituation, type Situation } from './options.ts'
import { drawScene, ratio, scenePoints, type Scene } from './scene.ts'

export const touchPoints = ['Forehead', 'Nose', 'Chin', 'Chest', 'Belly'] as const
export type Touch = (typeof touchPoints)[number]
export interface Measurement {
  id: string
  at: number
  angle?: number | undefined
  touch: Touch[]
  points?: Points | undefined
  facing?: Facing | undefined
  /** height / width of the photo that the points were placed on. */
  ratio?: number | undefined
  photo?: Photo | undefined
  note?: string | undefined
}
export type Trouble = 'stuck' | 'less'
export interface State {
  /** Newest first. */
  measurements: Measurement[]
  /** Days since the last workout. */
  since: number | undefined
  /** In days; 0 is none. */
  rhythm: number
  archived: boolean
  trouble: Partial<Record<PartId, Trouble>>
  /** The level for which the suggestion was put away. */
  kept: number | undefined
  message: { text: string; undo: () => void } | undefined
}

const day = 24 * 60 * 60 * 1000
const today = Date.now()
let state: State
const listeners = new Set<() => void>()
const set = (next: Partial<State>) => {
  state = { ...state, ...next }
  listeners.forEach((each) => each())
}
export const useStore = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => state,
  )

// --- Levels and suggestions (ticket 201) ---

const headPoints: Touch[] = ['Forehead', 'Nose', 'Chin']
/** 0 nothing, 1 the head, 2 the chest or belly. */
const touchRank = ({ touch }: Measurement) =>
  touch.some((each) => !headPoints.includes(each)) ? 2 : touch.length ? 1 : 0

function levelOf(measurement: Measurement, planLevel?: number) {
  const rank = touchRank(measurement)
  if (rank) return rank + 2
  const angle = measurement.angle ?? 90
  if (planLevel === 1) return angle <= 85 ? 2 : 1
  if (planLevel === 2) return angle >= 95 ? 1 : 2
  return angle >= 90 ? 1 : 2
}
const forLevel: Record<number, { main: { id: string; step?: string }; finish: { id: string } }> = {
  1: { main: { id: 'jefferson' }, finish: { id: 'hang' } },
  2: { main: { id: 'good-morning', step: 'On the floor' }, finish: { id: 'hang' } },
  3: { main: { id: 'straight-arm', step: 'On the floor' }, finish: { id: 'lifts' } },
  4: { main: { id: 'straight-arm', step: 'Feet raised' }, finish: { id: 'lifts' } },
}
const mainLevel = (plan: Plan) => {
  const main = plan.main
  if (main?.id === 'jefferson') return 1
  if (main?.id === 'good-morning') return 2
  if (main?.id === 'straight-arm') return main.step === 'Feet raised' ? 4 : 3
  return undefined
}
export interface Suggestion {
  level: number
  title: string
  changes: { part: PartId; from: string; to: string; slot: { id: string; step?: string } }[]
}
const named = (slot: { id: string; step?: string | undefined }, step: boolean) =>
  optionWith(slot.id).name + (step && slot.step ? `, ${slot.step.toLowerCase()}` : '')

export function suggestionFor({ measurements, kept, archived }: State, plan: Plan | undefined) {
  const [latest, before] = measurements
  if (!plan || archived || !latest) return undefined
  const now =
    mainLevel(plan) ??
    (plan.finish?.id === 'hang' ? 2 : plan.finish?.id === 'lifts' ? 3 : undefined)
  if (!now) return undefined
  const level = levelOf(latest, now)
  const worse = level < now
  if (level === now || level === kept) return undefined
  if (worse && !(before && levelOf(before, now) < now)) return undefined
  const wanted = forLevel[level]!
  const changes: Suggestion['changes'] = []
  if (mainLevel(plan) && mainLevel(plan) !== level) {
    const same = plan.main!.id === wanted.main.id
    changes.push({
      part: 'main',
      from: named(plan.main!, same),
      to: named(wanted.main, same),
      slot: wanted.main,
    })
  }
  if (['hang', 'lifts'].includes(plan.finish?.id ?? '') && plan.finish!.id !== wanted.finish.id)
    changes.push({
      part: 'finish',
      from: named(plan.finish!, false),
      to: named(wanted.finish, false),
      slot: wanted.finish,
    })
  if (!changes.length) return undefined
  const title = worse
    ? 'Your last two measurements were less deep.'
    : level === 4
      ? `Your ${latest.touch.includes('Chest') ? 'chest' : 'belly'} touches the floor now.`
      : level === 3
        ? 'Your head touches the floor now.'
        : 'You can lean forward now.'
  return { level, title, changes }
}
export function accept({ changes }: Suggestion) {
  const slots = Object.fromEntries(changes.map(({ part, slot }) => [part, slot])) as Plan
  const trouble = { ...state.trouble }
  changes.forEach(({ part }) => delete trouble[part])
  set({ message: undefined, kept: undefined, trouble })
  change(slots, changes.length > 1 ? 'Both stretches are changed.' : 'The stretch is changed.')
}
export const keepMine = ({ level }: Suggestion) => set({ kept: level })
export const answered = (part: PartId) => {
  const trouble = { ...state.trouble }
  delete trouble[part]
  set({ trouble, kept: undefined, message: undefined })
}

/** How one measurement compares with the one before it. */
export function compared(
  measurement: Measurement,
): { text: string; calm?: string; better: boolean } | undefined {
  const { measurements } = state
  const before = measurements[measurements.findIndex(({ id }) => id === measurement.id) + 1]
  if (!before) return undefined
  const less = {
    text: 'Less deep than last time.',
    calm: 'That happens, for example when you are not warmed up.',
    better: false,
  }
  const rank = touchRank(measurement) - touchRank(before)
  if (rank > 0) return { text: 'Deeper than last time.', better: true }
  if (rank < 0) return less
  if (measurement.angle === undefined || before.angle === undefined) return undefined
  const difference = before.angle - measurement.angle
  if (Math.abs(difference) <= 5) return { text: 'About the same as last time.', better: false }
  return difference > 0 ? { text: `${difference}° deeper than last time.`, better: true } : less
}

// --- Words ---

const dates = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long' })
const short = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })
export const date = ({ at }: Measurement) => dates.format(at)
export const shortDate = ({ at }: Measurement) => short.format(at)
export const degrees = (angle: number) => `${angle}°`.replace('-', '−')
export function touchText({ touch }: Measurement) {
  if (!touch.length) return 'Nothing touches the floor yet'
  const words = touch.map((each) => each.toLowerCase())
  const last = words.pop()!
  const all = words.length ? `${words.join(', ')} and ${last}` : last
  return `${all[0]!.toUpperCase()}${all.slice(1)} on the floor`
}
export const weeksBetween = (a: Measurement, b: Measurement) => {
  const days = Math.round(Math.abs(a.at - b.at) / day)
  return days < 14 ? `${days} days` : `${Math.round(days / 7)} weeks`
}

/** The table of ticket 199. */
export function statusText({ since, rhythm }: State) {
  if (since === undefined) return {}
  if (since === 0) return { main: 'Done today' }
  const last = since === 1 ? 'Last done yesterday' : `Last done ${since} days ago`
  if (since > 14)
    return { main: last, welcome: 'Welcome back. Start a bit lighter and see how deep you get.' }
  if (!rhythm) return { main: last }
  if (since >= rhythm) return { main: last, then: 'go when you feel recovered' }
  const left = rhythm - since
  return { main: last, then: `rest about ${left} more ${left === 1 ? 'day' : 'days'}` }
}

// --- Changing measurements ---

const sorted = (all: Measurement[]) => [...all].sort((a, b) => b.at - a.at)
function store(measurements: Measurement[], more: Partial<State> = {}) {
  forget()
  set({ measurements: sorted(measurements), ...more })
  const latest = state.measurements[0]
  const answers = ['cannot', 'lean', 'head', 'chest']
  fillIn(
    latest && answers[levelOf(latest) - 1],
    latest && `Filled in from your measurement of ${date(latest)}. You can change it.`,
  )
}
export const saveMeasurement = (measurement: Measurement) =>
  store([...state.measurements.filter(({ id }) => id !== measurement.id), measurement], {
    message: undefined,
  })
export function deleteMeasurement(measurement: Measurement) {
  const before = state.measurements
  store(
    before.filter(({ id }) => id !== measurement.id),
    {
      message: {
        text: `The measurement of ${date(measurement)} is deleted.`,
        undo: () => store(before, { message: undefined }),
      },
    },
  )
}
export function deletePhoto(measurement: Measurement) {
  const before = state.measurements
  store(
    before.map((each) => (each.id === measurement.id ? { ...each, photo: undefined } : each)),
    {
      message: {
        text: 'The photo is deleted. The angle stays.',
        undo: () => store(before, { message: undefined }),
      },
    },
  )
}
export const clearMessage = () => state.message && set({ message: undefined })
export const setRhythm = (rhythm: number) => set({ rhythm })
/** As if the workout was done. */
export const doWorkout = () => set({ since: 0 })
export const bringBack = () => set({ archived: false })

// --- Situations ---

type Row = [daysAgo: number, angle: number | undefined, touch: Touch[], keeps: Keeps, note?: string]
type Keeps = 'photo' | 'points' | 'number'
const long: Row[] = [
  [92, 88, [], 'photo', 'First time'],
  [75, 79, [], 'photo'],
  [61, 71, [], 'points'],
  [47, 58, [], 'number', 'Forgot the tripod'],
  [33, 44, [], 'photo'],
]
const deep: Row[] = [
  ...long,
  [24, 36, [], 'photo'],
  [16, undefined, ['Forehead'], 'number'],
  [5, 27, ['Forehead', 'Nose'], 'photo', 'Warm, after climbing'],
]
const rows: Record<Situation, Row[]> = {
  none: [],
  measured: [
    [12, 88, [], 'photo'],
    [2, 79, [], 'photo'],
  ],
  new: [[1, 88, [], 'photo']],
  resting: long,
  ready: deep,
  suggest: [...long, [12, 36, [], 'photo'], [0, 27, ['Forehead'], 'photo']],
  worse: [...long, [1, 53, [], 'photo']],
  stuck: long,
  back: deep,
  archived: long,
}
const plans: Record<2 | 3, Plan> = {
  2: {
    loosen: { id: 'none' },
    legs: { id: 'tailor' },
    main: { id: 'good-morning', step: 'On the floor' },
    finish: { id: 'hang' },
  },
  3: {
    loosen: { id: 'none' },
    legs: { id: 'pike' },
    main: { id: 'straight-arm', step: 'On the floor' },
    finish: { id: 'lifts' },
  },
}
const since: Partial<Record<Situation, number>> = {
  resting: 2,
  ready: 5,
  suggest: 1,
  worse: 3,
  stuck: 5,
  back: 20,
  archived: 30,
}
let round = 0
function begin(situation: Situation) {
  const mine = ++round
  const scenes: [string, Scene][] = []
  const measurements = rows[situation].map(([ago, angle, touch, keeps, note], index) => {
    const id = `m${index}`
    const at = today - ago * day - (ago ? 2 : 1) * 60 * 60 * 1000
    if (angle === undefined || keeps === 'number') return { id, at, angle, touch, note }
    const scene: Scene = {
      angle,
      facing: index === 1 ? 'left' : 'right',
      down: touch.length > 0,
      seed: index,
    }
    if (keeps === 'photo') scenes.push([id, scene])
    return { id, at, angle, touch, note, points: scenePoints(scene), facing: scene.facing, ratio }
  })
  state = {
    measurements: [],
    since: since[situation],
    rhythm: 5,
    archived: situation === 'archived',
    trouble: situation === 'stuck' ? { main: 'stuck', legs: 'less' } : {},
    kept: undefined,
    message: undefined,
  }
  const planless = situation === 'none' || situation === 'measured'
  reset(
    planless ? undefined : plans[situation === 'ready' || situation === 'back' ? 3 : 2],
    situation === 'ready' ? ['Hollow body hold'] : [],
  )
  store(measurements)
  for (const [id, scene] of scenes)
    void drawScene(scene).then((photo) => {
      if (mine !== round) return
      set({
        measurements: state.measurements.map((each) =>
          each.id === id ? { ...each, photo } : each,
        ),
      })
    })
}
export function beginAt(situation: Situation) {
  setOptions({ situation })
  begin(situation)
}
// The tests of the app have no canvas, and know of no prototype.
begin(import.meta.env.MODE === 'test' ? 'none' : startSituation)
