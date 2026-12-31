/* eslint-disable */
// PROTOTYPE for ticket 136, throwaway. Which variant shows, the Plans, and the rules of tickets 129 to 133.
// Exercises, Routines and Sessions are in the app's own (separate) database; Plans are in localStorage.
import { useSyncExternalStore } from 'react'
import { db } from '../data/db.ts'
import type { Exercise } from '../data/exercises.ts'
import type { Prescription, Routine } from '../data/routines.ts'
import { useRoutinesById } from '../data/routines.ts'
import { loggedSets, startSession, useSessions, type Session } from '../data/sessions.ts'
import {
  builtIns,
  categories,
  categoryOrder,
  examples,
  type Category,
  type Key,
  type Kind,
} from './plans.ts'

export type Part = 'find' | 'choose' | 'home' | 'adjust'
export const partNames: Record<Part, string> = {
  find: 'Finding a plan',
  choose: 'Choosing exercises',
  home: 'Following it on Home',
  adjust: 'Your plan and its weeks',
}
export const variants: Record<Part, Record<string, string>> = {
  find: { A: 'Cards on Home', B: 'Inside New routine', C: 'A page of its own' },
  choose: { A: 'One page', B: 'One at a time', C: 'In the routines' },
  home: { A: 'Group of rows', B: 'Next one large', C: 'Weeks as a path' },
  adjust: { A: 'Table of sets', B: 'Week by week', C: 'In the routine editor' },
}

export interface Cycle {
  id: string
  /** The latest choice of a week: Sessions count for the week when they were started under it. */
  choice: string
  week: number
  choiceAt: number
  ended?: 'finished' | 'stopped'
}
export interface Plan {
  id: string
  key: Key
  name: string
  weeks: number
  routineIds: string[]
  kinds: Record<string, Kind>
  /** Per Prescription, per week. */
  sets: Record<string, number[]>
  /** Which place in the built-in plan a Prescription came from, to fill in the other plan. */
  origin: Record<string, Category>
  archived?: boolean
  cycle?: Cycle
}
interface State {
  variant: Record<Part, string>
  plans: Plan[]
  tags: Record<
    string,
    { plan: string; cycle: string; choice: string; week: number; deload: boolean }
  >
  /** Finished Cycles whose advice was answered, in order. */
  finished: Key[]
  message?: { text: string; undo?: Plan[] } | undefined
}

const storeKey = 'prototype-138-plans'
const fresh = (): State => ({
  variant: { find: 'A', choose: 'A', home: 'B', adjust: 'B' },
  plans: [],
  tags: {},
  finished: [],
})
let state: State = { ...fresh(), ...(JSON.parse(localStorage.getItem(storeKey) ?? '{}') as object) }
if (!localStorage.getItem('prototype-136-round-2')) {
  localStorage.setItem('prototype-136-round-2', 'yes')
  state = { ...state, variant: { ...state.variant, home: 'B', adjust: 'B' } }
}
for (const part of Object.keys(variants) as Part[]) {
  const asked = new URLSearchParams(location.search).get(part)?.toUpperCase()
  if (asked && asked in variants[part])
    state = { ...state, variant: { ...state.variant, [part]: asked } }
}
const listeners = new Set<() => void>()
export function setState(change: Partial<State>) {
  state = { ...state, ...change }
  localStorage.setItem(storeKey, JSON.stringify(state))
  for (const listener of listeners) listener()
}
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
export const usePrototype = () => useSyncExternalStore(subscribe, () => state)
export const setVariant = (part: Part, letter: string) =>
  setState({ variant: { ...state.variant, [part]: letter } })
export const changePlan = (id: string, change: (plan: Plan) => Partial<Plan>) =>
  setState({ plans: state.plans.map((p) => (p.id === id ? { ...p, ...change(p) } : p)) })

/* The rules */

const DAY = 86_400_000
const dayOf = (time: number) => {
  const d = new Date(time)
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY)
}

export interface View {
  plan: Plan
  routines: Routine[]
  running: boolean
  /** Of a Cycle that ran to its end and whose advice still waits. */
  finished: boolean
  week: number
  deload: boolean
  done: Set<string>
  next?: { routine: Routine; rest: boolean } | undefined
  /** Days without a Session of the Plan, when that has to be asked about. */
  away?: number | undefined
}

function viewOf(plan: Plan, sessions: Session[], byId: Map<string, Routine>, s = state): View {
  const routines = plan.routineIds.flatMap((id) => {
    const r = byId.get(id)
    return r && !r.archived && r.deletedAt === null ? [r] : []
  })
  const mine = sessions.filter(
    (each) =>
      s.tags[each.id]?.plan === plan.id && each.exercises.some((e) => loggedSets(e).length > 0),
  )
  const cycle = plan.cycle
  let week = cycle?.week ?? 1
  const doneIn = (w: number) =>
    new Set(
      mine
        .filter((each) => s.tags[each.id]!.choice === cycle?.choice && s.tags[each.id]!.week === w)
        .map((each) => each.routineId!),
    )
  while (
    cycle &&
    routines.length > 0 &&
    week <= plan.weeks &&
    routines.every((r) => doneIn(week).has(r.id))
  )
    week++
  const finished =
    !!cycle && cycle.ended !== 'stopped' && (cycle.ended === 'finished' || week > plan.weeks)
  const running = !!cycle && !cycle.ended && !finished
  week = Math.min(week, plan.weeks)
  const done = running ? doneIn(week) : new Set<string>()

  const lastDay = (kind: Kind) => {
    const times = mine
      .filter((each) => plan.kinds[each.routineId!] === kind)
      .map((each) => each.startedAt)
    return times.length > 0 ? dayOf(Math.max(...times)) : -Infinity
  }
  const ready = (r: Routine) => {
    const kind = plan.kinds[r.id]!
    const apart = plan.key === 'skill' ? 'skill' : 'hypertrophy'
    return Math.max(
      kind === apart ? lastDay(kind) + 2 : -Infinity,
      kind === 'skill' ? lastDay('hypertrophy') + 1 : -Infinity,
    )
  }
  const today = dayOf(Date.now())
  const open = routines.filter((r) => !done.has(r.id))
  const now = open.find((r) => ready(r) <= today)
  const first = now ?? [...open].sort((a, b) => ready(a) - ready(b))[0]
  const since = Math.max(cycle?.choiceAt ?? 0, ...mine.map((each) => each.startedAt))
  const days = dayOf(Date.now()) - dayOf(since)
  return {
    plan,
    routines,
    running,
    finished,
    week,
    deload: week === plan.weeks,
    done,
    next: running && first ? { routine: first, rest: !now } : undefined,
    away: running && week > 1 && days > 14 ? days : undefined,
  }
}

/** The Plans that are not Archived. `undefined` while loading. */
export function usePlans(): View[] | undefined {
  const s = usePrototype()
  const sessions = useSessions()
  const byId = useRoutinesById()
  if (!sessions || !byId) return undefined
  return s.plans
    .filter((p) => !p.archived)
    .map((p) => viewOf(p, sessions, byId, s))
    .filter((v) => v.routines.length > 0)
}
export const usePlanOf = (routineId: string | null | undefined) =>
  usePrototype().plans.find((p) => routineId && p.routineIds.includes(routineId))

/** The number of Sets in each week. One that the athlete added has the same every week, and 1 in the last. */
export const setsOf = (plan: Plan, prescription: Prescription): number[] =>
  plan.sets[prescription.id] ??
  Array.from({ length: plan.weeks }, (_, i) => (i === plan.weeks - 1 ? 1 : prescription.sets.min))

/* What the athlete does */

const newCycle = (week = 1): Cycle => ({
  id: crypto.randomUUID(),
  choice: crypto.randomUUID(),
  week,
  choiceAt: Date.now(),
})
export const startCycle = (id: string) => {
  settleAdvice()
  changePlan(id, () => ({ cycle: newCycle() }))
}
export const chooseWeek = (id: string, week: number) =>
  changePlan(id, ({ cycle }) => ({
    cycle: { ...cycle!, choice: crypto.randomUUID(), week, choiceAt: Date.now() },
  }))
/** After a break: the week goes on as it was. */
export const goOn = (id: string) =>
  changePlan(id, ({ cycle }) => ({ cycle: { ...cycle!, choiceAt: Date.now() } }))
export const endCycle = (id: string, ended: 'finished' | 'stopped') =>
  changePlan(id, ({ cycle }) => ({ cycle: { ...cycle!, ended } }))

/** The advice was answered: the finished Cycle now only counts. */
let views: View[] = []
export const rememberViews = (v: View[]) => (views = v)
export function settleAdvice() {
  const waiting = views.filter((v) => v.finished)
  if (waiting.length === 0) return
  setState({
    finished: [...state.finished, ...waiting.map((v) => v.plan.key)],
    plans: state.plans.map((p) => {
      if (!waiting.some((v) => v.plan.id === p.id)) return p
      const { cycle, ...rest } = p
      return rest
    }),
  })
}
/** How many Cycles of this kind were finished in a row, this one included. */
export const inARow = (key: Key, earlier: Key[]) => {
  let count = 1
  for (const each of [...earlier].reverse()) {
    if (each !== key) break
    count++
  }
  return count
}

export async function startPlanned(routine: Routine): Promise<Session> {
  const plan = state.plans.find((p) => !p.archived && p.routineIds.includes(routine.id))
  if (!plan) return startSession(routine)
  const view = viewOf(
    plan,
    (await db.sessions.toArray()).filter((s) => s.deletedAt === null),
    new Map((await db.routines.toArray()).map((r) => [r.id, r])),
  )
  const week = view.running ? view.week : 1
  const session = await startSession({
    ...routine,
    prescriptions: routine.prescriptions.map((p) => {
      const n = setsOf(plan, p)[week - 1]!
      return { ...p, sets: { min: n, max: n } }
    }),
  })
  if (view.running) tag(session.id, plan, week)
  return session
}
function tag(sessionId: string, plan: Plan, week: number) {
  const { id: cycle, choice } = plan.cycle!
  setState({
    tags: {
      ...state.tags,
      [sessionId]: { plan: plan.id, cycle, choice, week, deload: week === plan.weeks },
    },
  })
}

/* Adding */

export interface Choice {
  /** Of `examples`, or `own:` and the id of an Exercise. */
  from: string
  /** The name of the Progression step. */
  step?: string | undefined
}
export type Choices = Record<Category, Choice>
export interface Option {
  from: string
  name: string
  ladder: string[]
  start?: string | undefined
  hint?: string | undefined
  /** The athlete's own Exercise that it is, or becomes. */
  own?: Exercise | undefined
}
const same = (e: Exercise, name: string, measure: string) =>
  e.name.trim().toLowerCase() === name.toLowerCase() && e.measureType === measure
/** The plan's examples first, then any Exercise of the athlete's own with the right Measure type. */
export function optionsFor(category: Category, exercises: Exercise[]) {
  const { from, measureType } = categories[category]
  const fromPlan: Option[] = from.map((key) => {
    const { name, ladder = [], start = 0, hint } = examples[key]!
    const own = exercises.find((e) => same(e, name, measureType))
    const steps = own?.ladder?.length
      ? [
          ...own.ladder.map((s) => s.name),
          ...ladder.filter(
            (s) => !own.ladder!.some((o) => o.name.toLowerCase() === s.toLowerCase()),
          ),
        ]
      : ladder
    return { from: key, name: own?.name ?? name, ladder: steps, start: ladder[start], hint, own }
  })
  const others: Option[] = exercises
    .filter(
      (e) =>
        !e.archived && e.measureType === measureType && !fromPlan.some((o) => o.own?.id === e.id),
    )
    .map((e) => ({
      from: `own:${e.id}`,
      name: e.name,
      ladder: e.ladder?.map((s) => s.name) ?? [],
      start: e.ladder?.[0]?.name,
      own: e,
    }))
  return { fromPlan, others }
}
export const optionOf = (category: Category, choice: Choice, exercises: Exercise[]): Option => {
  const { fromPlan, others } = optionsFor(category, exercises)
  return [...fromPlan, ...others].find((o) => o.from === choice.from) ?? fromPlan[0]!
}
export const firstChoices = () =>
  Object.fromEntries(
    categoryOrder.map((c) => {
      const from = categories[c].from[0]!
      const { ladder, start = 0 } = examples[from]!
      return [c, { from, step: ladder?.[start] }]
    }),
  ) as Choices

/** What the athlete does now in another Plan, with the step of the last time. */
export async function currentChoices(planId: string): Promise<Choices> {
  const plan = state.plans.find((p) => p.id === planId)
  const choices = firstChoices()
  if (!plan) return choices
  const routines = await db.routines.bulkGet(plan.routineIds)
  const exercises = await db.exercises.toArray()
  const sessions = (await db.sessions.toArray()).sort((a, b) => b.startedAt - a.startedAt)
  for (const p of routines.flatMap((r) => r?.prescriptions ?? []).reverse()) {
    const category = plan.origin[p.id]
    const e = exercises.find((each) => each.id === p.exerciseId)
    if (!category || !e || e.measureType !== categories[category].measureType) continue
    const lastStep = sessions
      .flatMap((s) =>
        s.exercises.filter((x) => x.prescriptionId === p.id && loggedSets(x).length > 0),
      )
      .at(0)?.step
    const { fromPlan, others } = optionsFor(category, exercises)
    const option = [...fromPlan, ...others].find((o) => o.own?.id === e.id)
    if (option)
      choices[category] = {
        from: option.from,
        step: e.ladder?.find((s) => s.id === (lastStep ?? p.step?.from))?.name,
      }
  }
  return choices
}

export const stamp = (at = Date.now()) => ({ createdAt: at, updatedAt: at, deletedAt: null })

export async function addPlan(key: Key, choices: Choices): Promise<Plan> {
  const built = builtIns[key]
  const again = state.plans.filter((p) => p.key === key).length
  const suffix = again > 0 ? ` (${again + 1})` : ''
  const known = (await db.exercises.toArray()).filter((e) => e.deletedAt === null)
  const uses = {} as Record<Category, { exercise: Exercise; step?: string | undefined }>
  for (const category of categoryOrder) {
    const choice = choices[category]
    const option = optionOf(category, choice, known)
    const example = examples[choice.from]
    let exercise = known.find((e) => e.id === option.own?.id)
    if (!exercise) {
      exercise = {
        ...stamp(),
        id: crypto.randomUUID(),
        name: option.name,
        measureType: categories[category].measureType,
        ...(option.ladder.length > 0 && {
          ladder: option.ladder.map((name) => ({ id: crypto.randomUUID(), name })),
        }),
        ...(example?.noWeight && { noAddedWeight: true }),
      }
      known.push(exercise)
    } else delete exercise.archived
    let step = exercise.ladder?.find((s) => s.name === choice.step)
    if (choice.step && !step) {
      step = { id: crypto.randomUUID(), name: choice.step }
      exercise.ladder = [...(exercise.ladder ?? []), step]
    }
    await db.exercises.put(exercise)
    uses[category] = { exercise, step: step?.id }
  }
  const plan: Plan = {
    id: crypto.randomUUID(),
    key,
    name: built.name + suffix,
    weeks: built.weeks,
    routineIds: [],
    kinds: {},
    sets: {},
    origin: {},
  }
  let at = Date.now()
  for (const r of built.routines) {
    const id = crypto.randomUUID()
    const skill = r.kind === 'skill'
    const prescriptions = r.items.map(([category, sets]): Prescription => {
      const { exercise, step } = uses[category]
      const { min, max } = categories[category]
      const p: Prescription = {
        id: crypto.randomUUID(),
        exerciseId: exercise.id,
        sets: { min: sets[0]!, max: sets[0]! },
        amount: { min, max },
        rest: skill ? { min: 180, max: 300 } : { min: 120, max: 300 },
        ...(step && { step: { from: step, to: step } }),
      }
      plan.sets[p.id] = sets
      plan.origin[p.id] = category
      return p
    })
    await db.routines.add({
      ...stamp(at++),
      id,
      name: r.name + suffix,
      icon: skill ? 'power' : 'strength',
      colour: skill ? 3 : 2,
      prescriptions,
    })
    plan.routineIds.push(id)
    plan.kinds[id] = r.kind
  }
  // With another Cycle running, it is only added.
  settleAdvice()
  const busy = state.plans.some((p) => !p.archived && p.cycle && !p.cycle.ended)
  if (!busy) plan.cycle = newCycle()
  setState({ plans: [...state.plans, plan] })
  return plan
}

/* The test data */

export const own = (
  id: string,
  name: string,
  measureType: 'reps' | 'seconds',
  ladder: string[] = [],
  more: Partial<Exercise> = {},
): Exercise => ({
  ...stamp(),
  id,
  name,
  measureType,
  ...(ladder.length > 0 && { ladder: ladder.map((s, i) => ({ id: `${id}-${i}`, name: s })) }),
  ...more,
})
const dose = (exerciseId: string, sets: number, min: number, max = min): Prescription => ({
  id: `own-${exerciseId}`,
  exerciseId,
  sets: { min: sets, max: sets },
  amount: { min, max },
  rest: { min: 90, max: 90 },
})

export async function reset(withOwn = true) {
  await Promise.all([db.exercises.clear(), db.routines.clear(), db.sessions.clear()])
  views = []
  const { variant } = state
  localStorage.removeItem('truebeta-rest-timer')
  state = { ...fresh(), variant }
  if (withOwn) {
    await db.exercises.bulkPut([
      own('m1', 'Pull-up', 'reps'),
      own('m2', 'Push-up', 'reps'),
      own('m3', 'Pancake stretch', 'seconds', ['Elevated', 'Flat'], { noAddedWeight: true }),
      own('m4', 'Ring row', 'reps'),
      own('m5', 'Dead hang', 'seconds'),
    ])
    await db.routines.bulkPut([
      {
        ...stamp(1),
        id: 'r-push',
        name: 'Push and core',
        icon: 'endurance',
        colour: 1,
        prescriptions: [dose('m2', 3, 8, 12)],
      },
      {
        ...stamp(2),
        id: 'r-flex',
        name: 'Evening stretch',
        icon: 'flexibility',
        colour: 5,
        prescriptions: [dose('m3', 3, 60)],
      },
    ])
  }
  setState({})
}

/** Every workout up to a point in the Cycle. `ago`: how many days ago the last ones were, latest first. */
export async function train(
  plan: Plan,
  week: number,
  doneInWeek: number,
  ago: number[],
  better = false,
) {
  const routines = (await db.routines.bulkGet(plan.routineIds)) as Routine[]
  const all = [
    ...Array.from({ length: week - 1 }, (_, w) => routines.map((r) => [w + 1, r] as const)).flat(),
    ...routines.slice(0, doneInWeek).map((r) => [week, r] as const),
  ].reverse()
  const cycle = { ...newCycle(), choiceAt: 0 }
  changePlan(plan.id, () => ({ cycle }))
  const current = { ...plan, cycle }
  const now = new Date()
  let last: Session | undefined
  for (const [i, [w, r]] of all.entries()) {
    const back = ago[i] ?? ago.at(-1)! + (i - ago.length + 1) * 2
    // Today's was a while ago, but still today.
    const at =
      back === 0
        ? Math.max(
            Date.now() - 45 * 60_000,
            new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime(),
          ) - i
        : new Date(now.getFullYear(), now.getMonth(), now.getDate() - back, 18).getTime()
    const exercises = await db.exercises.bulkGet(r.prescriptions.map((p) => p.exerciseId))
    const session: Session = {
      ...stamp(at),
      id: crypto.randomUUID(),
      startedAt: at,
      note: '',
      routineId: r.id,
      prescriptions: r.prescriptions.map((p) => {
        const n = setsOf(plan, p)[w - 1]!
        return { ...p, sets: { min: n, max: n } }
      }),
      exercises: r.prescriptions.map((p, x) => {
        const e = exercises[x]!
        const n = setsOf(plan, p)[w - 1]!
        const span = p.amount.max - p.amount.min
        const top = Math.min(
          p.amount.max,
          p.amount.min + Math.round((span * (w - 1)) / plan.weeks) + 1,
        )
        const place = e.ladder?.findIndex((s) => s.id === p.step?.from) ?? -1
        const step =
          place >= 0
            ? e.ladder![Math.min(place + (better && w > 2 ? 1 : 0), e.ladder!.length - 1)]!.id
            : undefined
        return {
          id: crypto.randomUUID(),
          exerciseId: p.exerciseId,
          prescriptionId: p.id,
          sets: Array.from({ length: n }, (_, k) => ({
            measureType: e.measureType,
            value: Math.max(1, top - (k > 1 ? 1 : 0)),
          })),
          ...(step && { step }),
        }
      }),
    }
    await db.sessions.add(session)
    tag(session.id, current, w)
    last ??= session
  }
  return last
}
export const added = async (key: Key = 'hypertrophy', choices = firstChoices()) =>
  addPlan(key, choices)

export const situations: Record<
  string,
  { name: string; go: () => Promise<{ to: string; state?: unknown }> }
> = {
  new: { name: '1. Never used TrueBeta', go: async () => (await reset(false), { to: '/' }) },
  own: { name: '2. My own routines, no plan yet', go: async () => (await reset(), { to: '/' }) },
  week2: {
    name: '3. Week 2, half done',
    go: async () => (await reset(), await train(await added(), 2, 2, [2, 3]), { to: '/' }),
  },
  rest: {
    name: '4. Week 2, what is left needs rest first',
    go: async () => (await reset(), await train(await added(), 2, 2, [0, 1]), { to: '/' }),
  },
  after: {
    name: '5. Just finished Skill 2: go on with hypertrophy?',
    go: async () => {
      await reset()
      const last = await train(await added(), 2, 3, [0, 3, 4])
      return { to: `/sessions/${last!.id}/summary`, state: { finished: true } }
    },
  },
  deload: {
    name: '6. The deload week',
    go: async () => (await reset(), await train(await added(), 6, 1, [1]), { to: '/' }),
  },
  away: {
    name: '7. Back after 18 days without training',
    go: async () => (await reset(), await train(await added(), 3, 1, [18]), { to: '/' }),
  },
  finish: {
    name: '8. Just finished the last workout of the plan',
    go: async () => {
      await reset()
      const last = await train(await added(), 6, 4, [0, 2])
      return { to: `/sessions/${last!.id}/summary`, state: { finished: true } }
    },
  },
  second: {
    name: '9. Second hypertrophy cycle finished: advice to change',
    go: async () => {
      await reset()
      await train(await added(), 6, 4, [1, 2])
      setState({ finished: ['hypertrophy'] })
      return { to: '/' }
    },
  },
  progress: {
    name: '10. Second skill cycle finished: are you getting better?',
    go: async () => {
      await reset()
      await train(await added('skill'), 5, 4, [1, 3], true)
      setState({ finished: ['skill'] })
      return { to: '/' }
    },
  },
  none: {
    name: '11. A plan without a running cycle',
    go: async () => {
      await reset()
      const plan = await added()
      await train(plan, 2, 1, [6])
      endCycle(plan.id, 'stopped')
      return { to: '/' }
    },
  },
  two: {
    name: '12. Two plans at the same time',
    go: async () => {
      await reset()
      await train(await added(), 2, 2, [2, 3])
      const skill = await added('skill')
      await train(skill, 1, 1, [2])
      return { to: '/' }
    },
  },
}
