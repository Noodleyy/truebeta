// PROTOTYPE for ticket 206, throwaway. What is asked, suggested, picked and saved. All of it in memory.
import { useSyncExternalStore } from 'react'
import { questions, type Question } from './questions.ts'

export type PartId = 'loosen' | 'legs' | 'main' | 'finish'
export const parts: { id: PartId; name: string }[] = [
  { id: 'loosen', name: 'Loosen up' },
  { id: 'legs', name: 'Legs' },
  { id: 'main', name: 'Main stretch' },
  { id: 'finish', name: 'Finish' },
]
export const partName = (id: PartId) => parts.find((each) => each.id === id)!.name

export interface Option {
  id: string
  /** Without one it is the athlete's own. */
  part?: PartId
  name: string
  sentence: string
  dose: string
  sets: number
  kg?: number
  steps?: string[]
}
const stretch = (
  id: string,
  part: PartId,
  name: string,
  sentence: string,
  dose: string,
  sets: number,
  kg?: number,
  steps?: string[],
): Option => ({ id, part, name, sentence, dose, sets, ...(kg && { kg }), ...(steps && { steps }) })
const own = (name: string, sentence: string, dose: string): Option => ({
  id: `own:${name}`,
  name,
  sentence,
  dose,
  sets: 3,
})
/** Starting doses and sentences of ticket 197. */
const options: Option[] = [
  stretch(
    'calf',
    'loosen',
    'Standing calf stretch',
    'Stand on a step and let one heel sink.',
    '3 × 60 s',
    3,
  ),
  stretch(
    'tailor',
    'legs',
    'Tailor’s pose',
    'Sit against a wall, soles together, and let your knees drop.',
    '3-4 × 8 · 5 kg per side',
    3,
    5,
  ),
  stretch(
    'pike',
    'legs',
    'Standing pike good morning',
    'Stand with straight legs and bend forward.',
    '3-4 × 8 · 5 kg',
    3,
    5,
  ),
  stretch('flyes', 'legs', 'Adductor flyes', 'Lie on your back and open your legs.', '3 × 8', 3),
  stretch(
    'drop',
    'legs',
    'Drop stance squat',
    'Stand wide and sink down over one leg.',
    '3 × 5-8 per leg',
    3,
  ),
  stretch(
    'jefferson',
    'main',
    'Straddle Jefferson curl',
    'Stand with your legs wide and slowly roll down.',
    '3-4 × 5 · 5 kg',
    3,
    5,
  ),
  stretch(
    'good-morning',
    'main',
    'Pancake good morning',
    'Sit with your legs wide and lean forward.',
    '3-4 × 6 · 5 kg',
    3,
    5,
    ['Hips raised', 'On the floor'],
  ),
  stretch(
    'straight-arm',
    'main',
    'Pancake straight arm lifts',
    'Fold forward and lift small weights just off the floor.',
    '3-4 × 3 · 0.5 kg per hand',
    3,
    0.5,
    ['On the floor', 'Feet raised'],
  ),
  stretch(
    'over',
    'main',
    'Over pancake isometrics',
    'Raise your feet and hold yourself just off the floor. Only if your belly touches the floor.',
    '2-3 × 20 s',
    2,
  ),
  stretch(
    'hang',
    'finish',
    'Standing pancake hang',
    'Hang forward with your legs wide and pull yourself deeper.',
    '2-3 × 3',
    2,
  ),
  stretch(
    'lifts',
    'finish',
    'Pancake lifts',
    'Sit with your legs wide and lift them.',
    '2-3 × 6',
    2,
  ),
  stretch(
    'single',
    'finish',
    'Single-leg pancake lifts',
    'Turn to one leg and lift it.',
    '2-3 × 6 per leg',
    2,
  ),
  // Made up, as if the athlete has them already.
  own('Couch stretch', 'Last done on 20 December', '3 × 45 s'),
  own('Seated good morning', 'Last done on 11 November', '3 × 8'),
  own('Butterfly stretch', 'Last done on 2 October', '2 × 60 s'),
]
export const optionWith = (id: string) => options.find((each) => each.id === id)!
export const ownOptions = options.filter((each) => !each.part)
/** As if these were in the app before, with a history. */
export const already: Record<string, 'yours' | 'archived'> = {
  'good-morning': 'yours',
  hang: 'archived',
}

export const variants = {
  D: 'Scrolls along',
  A: 'One flowchart',
  B: 'Step by step',
  C: 'Questions, then the plan',
} as const
export type Variant = keyof typeof variants
export const situations = {
  new: 'First time',
  measured: 'First time, measured',
  again: 'Making it again',
} as const
export type Situation = keyof typeof situations

const asked = new URLSearchParams(location.search)
const pick = <T extends string>(from: object, name: string, otherwise: T) =>
  Object.keys(from).includes(asked.get(name) ?? '') ? (asked.get(name) as T) : otherwise
export const variant: Variant = pick<Variant>(variants, 'v', 'D')
export const situation: Situation = pick<Situation>(situations, 's', 'new')
export const link = (path: string, step?: number) =>
  `${path}?${new URLSearchParams({ v: variant, s: situation, ...(step && { step: `${step}` }) })}`

/** What fills a part: the id of a stretch, or "none" when it is left out. */
export interface Slot {
  id: string
  step?: string | undefined
}
export type Plan = Partial<Record<PartId, Slot>>
interface State {
  answers: Partial<Record<Question['id'], string>>
  /** Picked by hand, which goes before the suggestion. */
  picks: Plan
  saved: Plan | undefined
  /** Added in the Routine editor, so outside the parts. */
  extra: string[]
  /** What the page says was just done, and how it was before. */
  done: { message: string; before: Plan | undefined } | undefined
}
const measured = situation !== 'new'
const fresh = { answers: measured ? { pancake: 'head' } : {}, picks: {} }
export const measurement = measured
  ? 'Filled in from your measurement of 28 December. You can change it.'
  : undefined

let state: State = {
  ...fresh,
  saved:
    situation === 'again'
      ? {
          loosen: { id: 'none' },
          legs: { id: 'tailor' },
          main: { id: 'good-morning', step: 'On the floor' },
          finish: { id: 'hang' },
        }
      : undefined,
  extra: situation === 'again' ? ['Hollow body hold'] : [],
  done: undefined,
}
const listeners = new Set<() => void>()
const set = (change: Partial<State>) => {
  state = { ...state, ...change }
  listeners.forEach((each) => each())
}
const useState206 = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => state,
  )

/** An answer chooses again, also where something was picked by hand. */
export function answer(question: Question, id: string) {
  const picks = { ...state.picks }
  delete picks[question.part]
  if (question.part === 'main') delete picks.finish
  set({ answers: { ...state.answers, [question.id]: id }, picks })
}
export const choose = (part: PartId, slot: Slot) => set({ picks: { ...state.picks, [part]: slot } })

interface Suggestion extends Slot {
  why: string
}
function suggest(part: PartId, { answers }: State): Suggestion | undefined {
  if (part === 'loosen') return undefined
  if (part === 'finish') {
    if (!answers.pancake) return undefined
    return answers.pancake === 'cannot' || answers.pancake === 'lean'
      ? { id: 'hang', why: 'Hanging teaches you to pull yourself deeper.' }
      : { id: 'lifts', why: 'You are deep enough to train lifting your legs.' }
  }
  const question = questions.find((each) => each.part === part)!
  const given = question.answers.find((each) => each.id === answers[question.id])
  if (!given) return undefined
  const steps = optionWith(given.to).steps
  return {
    id: given.to,
    why: given.why,
    step: given.extra ?? (given.to === 'good-morning' ? 'On the floor' : steps?.[0]),
  }
}

export function useMaking() {
  const now = useState206()
  const suggested = Object.fromEntries(parts.map(({ id }) => [id, suggest(id, now)])) as Partial<
    Record<PartId, Suggestion>
  >
  const plan: Plan = {}
  for (const { id } of parts) {
    const slot =
      now.picks[id] ??
      suggested[id] ??
      now.saved?.[id] ??
      (id === 'loosen' ? { id: 'none' } : undefined)
    if (slot) plan[id] = { id: slot.id, step: slot.step }
  }
  const open = parts.filter(({ id }) => !plan[id])
  const none = open.length === 0 && Object.values(plan).every(({ id }) => id === 'none')
  return {
    ...now,
    suggested,
    plan,
    started: Object.keys(now.picks).length > 0 || now.answers.knees !== undefined,
    /** Why it can't be saved yet. */
    missing: open.length
      ? `Answer the question for ${partName(open[0]!.id)}, or pick a stretch yourself.`
      : none
        ? 'Pick at least one stretch.'
        : undefined,
    /** For the first two answers (ticket 197). */
    hint:
      plan.finish?.id === 'hang' && suggested.finish?.id === 'hang'
        ? 'Do you get deep, but can’t you lift your legs off the floor? Then pick pancake lifts.'
        : undefined,
  }
}

export function save(plan: Plan) {
  const before = state.saved
  set({
    ...fresh,
    answers: {},
    saved: plan,
    extra: [],
    done: before && { message: 'Your plan is replaced.', before },
  })
}
/** Another stretch for one part, from the Pancake page. At once. */
export function swap(part: PartId, slot: Slot, before: Plan) {
  const name =
    slot.id === 'none'
      ? `${partName(part)} is left out.`
      : `${partName(part)}: ${optionWith(slot.id).name}.`
  set({ saved: { ...state.saved, [part]: slot }, done: { message: name, before } })
}
export const undo = () => set({ saved: state.done?.before, done: undefined })

export const optionsFor = (part: PartId) => options.filter((each) => each.part === part)
