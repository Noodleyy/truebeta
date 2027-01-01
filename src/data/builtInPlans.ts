// The content of the Built-in plans, texts included. No rule knows a plan by name, so that a new one
// is added here only. Based on the front lever program by Doctor Yaad.
import type { MeasureType } from './exercises.ts'
import type { RestRule, RoutineKind } from './plans.ts'
import type { RoutineIcon } from './routineLook.ts'
import type { Prescription, Range } from './routines.ts'

/** An Exercise that a Built-in plan offers. The athlete's own of this name is used instead. */
export interface PlanExercise {
  name: string
  measureType: MeasureType
  /** The names of the Progression steps, easiest first. */
  ladder?: string[]
  /** The step to start on, for every plan with a ladder. */
  startStep?: string
  noAddedWeight?: boolean
  /** What it is done on. */
  note?: string
}

/** A place in the Routines that the athlete chooses one Exercise for. */
export interface Category {
  /** Stored in every Prescription it fills, and the same in every plan. */
  id: string
  name: string
  /** The reps or seconds of each Set. */
  amount: Range
  /** The first is chosen at first. */
  exercises: PlanExercise[]
}

interface PlannedExercise {
  category: string
  /** The number of Sets of each week, the Deload week last. */
  sets: number[]
}

interface PlannedRoutine {
  name: string
  kind: RoutineKind
  icon: RoutineIcon
  /** Left out means the default. */
  progressHint?: Prescription['progressHint']
  /** In seconds, between Sets. */
  rest: Range
  prescriptions: PlannedExercise[]
}

/** What the app advises after a finished Cycle. A count is that of finished Cycles in a row. */
interface Advice {
  /** The id of the plan to change to. */
  other: string
  /** After one Cycle: another one. */
  afterOne: string
  /**
   * From two Cycles in a row: change to the other plan, with `again` to stay, or show what changed
   * in the Routines of the kind `about` and ask whether the athlete is getting better.
   */
  afterMore:
    | { change: (count: number) => string; again: string }
    | { ask: string; about: RoutineKind; yes: string; no: string }
}

export interface BuiltInPlan {
  id: string
  name: string
  /** How many weeks a Cycle takes. The last one is the Deload week. */
  weeks: number
  summary: string
  points: { title: string; text: string }[]
  credit: { text: string; links: { label: string; href: string }[] }
  categories: Category[]
  /** In order. */
  routines: PlannedRoutine[]
  restRules: RestRule[]
  advice: Advice
}

const frontLeverLadder = (first: string) => [
  first,
  'Tuck',
  'Advanced tuck',
  'One leg',
  'Straddle',
  'Full',
]

const onALowBar = 'On a low bar or rings.'

const frontLever = (name: string, measureType: MeasureType, firstStep: string): PlanExercise => ({
  name,
  measureType,
  ladder: frontLeverLadder(firstStep),
  startStep: 'Tuck',
  noAddedWeight: true,
})

const frontLeverRow = frontLever('Front lever row', 'reps', 'Front lever lean row')

const reps = (name: string): PlanExercise => ({ name, measureType: 'reps' })

/** The six categories of the front lever, which both plans have. */
const category = {
  unsupportedStatic: {
    id: 'unsupported-static',
    name: 'Unsupported static',
    amount: { min: 3, max: 10 },
    exercises: [frontLever('Front lever hold', 'seconds', 'Scapula hold')],
  },
  supportedStatic: {
    id: 'supported-static',
    name: 'Supported static',
    amount: { min: 10, max: 15 },
    exercises: [
      { name: 'Front lever lean', measureType: 'seconds', noAddedWeight: true, note: onALowBar },
    ],
  },
  straightArmDynamic: {
    id: 'straight-arm-dynamic',
    name: 'Straight arm dynamic',
    amount: { min: 1, max: 5 },
    exercises: [frontLever('Front lever pull', 'reps', 'Scapula pull')],
  },
  bentArmDynamic: {
    id: 'bent-arm-dynamic',
    name: 'Bent arm dynamic',
    amount: { min: 1, max: 5 },
    exercises: [frontLeverRow],
  },
  verticalPull: {
    id: 'vertical-pull',
    name: 'Vertical pull',
    amount: { min: 8, max: 12 },
    exercises: [
      reps('Pull-up'),
      { ...reps('Assisted pull-up'), noAddedWeight: true },
      reps('Lat pulldown'),
    ],
  },
  horizontalPull: {
    id: 'horizontal-pull',
    name: 'Horizontal pull',
    amount: { min: 8, max: 12 },
    exercises: [
      {
        ...reps('Bodyweight row'),
        ladder: ['Incline', 'Horizontal', 'Feet raised'],
        startStep: 'Incline',
        note: onALowBar,
      },
      frontLeverRow,
      reps('Barbell row'),
      reps('Dumbbell row'),
      reps('Cable row'),
    ],
  },
} satisfies Record<string, Category>

const sets = (of: Category, ...perWeek: number[]): PlannedExercise => ({
  category: of.id,
  sets: perWeek,
})

const skill = (name: string, prescriptions: PlannedExercise[]): PlannedRoutine => ({
  name,
  kind: 'skill',
  icon: 'power',
  rest: { min: 180, max: 300 },
  prescriptions,
})

const hypertrophy = (
  name: string,
  prescriptions: PlannedExercise[],
  progressHint?: PlannedRoutine['progressHint'],
): PlannedRoutine => ({
  name,
  kind: 'hypertrophy',
  icon: 'strength',
  rest: { min: 120, max: 300 },
  prescriptions,
  ...(progressHint && { progressHint }),
})

/** One full day between two Sessions of the kind. */
const dayBetween = (kind: RoutineKind): RestRule => ({ after: kind, before: kind, fullDays: 1 })
/** After a hypertrophy Routine, a skill one is ready from the next day. */
const skillNextDay: RestRule = { after: 'hypertrophy', before: 'skill', fullDays: 0 }

const credit = {
  text: 'Based on the front lever program by Doctor Yaad.',
  links: [
    { label: 'Video', href: 'https://youtu.be/rx0vr-teG7M' },
    {
      label: 'Article',
      href: 'https://doctoryaad.com/articles/the-most-comprehensive-front-lever-tutorial-program-included',
    },
  ],
}

const level = {
  title: 'Your level',
  text: 'pick what you can do within the range in every Set. If you drop below it, go easier.',
}
const deload = {
  title: 'Last week',
  text: 'a deload. Do 1 Set of everything, and go lighter too.',
}
const watchOut = {
  title: 'Watch out',
  text: 'this is only pulling. Add your own push training, and be careful with extra pulling such as hard climbing.',
}

const hypertrophyPlan: BuiltInPlan = {
  id: 'front-lever-hypertrophy',
  name: 'Front lever hypertrophy',
  weeks: 6,
  summary:
    "Build the pulling muscles for the front lever. Skill work stays light, so don't expect a longer hold yet.",
  points: [
    {
      title: 'Your week',
      text: '2 days with skill first and hypertrophy after it, or 4 separate days. Leave 1 to 2 rest days between hypertrophy workouts. Warm up first.',
    },
    level,
    {
      title: 'Going up',
      text: 'try to add a rep each week. Near the top of the range every time? Add weight or take a harder step.',
    },
    {
      title: 'Quality',
      text: 'use the full range of motion. Film your skill Sets and watch them while you rest.',
    },
    deload,
    watchOut,
  ],
  credit,
  categories: Object.values(category),
  routines: [
    skill('Skill 1', [
      sets(category.unsupportedStatic, 2, 2, 2, 2, 2, 1),
      sets(category.supportedStatic, 2, 2, 2, 2, 2, 1),
      sets(category.straightArmDynamic, 1, 2, 2, 2, 2, 1),
      sets(category.bentArmDynamic, 1, 2, 2, 2, 2, 1),
    ]),
    hypertrophy('Hypertrophy 1', [
      sets(category.verticalPull, 2, 3, 3, 4, 4, 1),
      sets(category.horizontalPull, 2, 2, 3, 3, 4, 1),
    ]),
    skill('Skill 2', [
      sets(category.unsupportedStatic, 1, 1, 1, 1, 1, 1),
      sets(category.supportedStatic, 1, 1, 1, 1, 1, 1),
      sets(category.straightArmDynamic, 2, 2, 2, 2, 2, 1),
      sets(category.bentArmDynamic, 2, 2, 2, 2, 2, 1),
    ]),
    hypertrophy('Hypertrophy 2', [
      sets(category.horizontalPull, 2, 3, 3, 4, 4, 1),
      sets(category.verticalPull, 2, 2, 3, 3, 4, 1),
    ]),
  ],
  restRules: [dayBetween('hypertrophy'), skillNextDay],
  advice: {
    other: 'front-lever-skill',
    afterOne: '6 weeks done. Do it once more to build more muscle, before you go back to skill.',
    afterMore: {
      change: (count) =>
        `That makes ${count} in a row. Now use your new strength: go on with Front lever skill, 5 weeks.`,
      again: 'Another hypertrophy cycle instead',
    },
  },
}

const skillPlan: BuiltInPlan = {
  id: 'front-lever-skill',
  name: 'Front lever skill',
  weeks: 5,
  summary:
    'Get better at the front lever itself. It can feel like little work: that keeps you fresh for good Sets.',
  points: [
    {
      title: 'Your week',
      text: '3 skill workouts with at least 1 rest day in between. Do the hypertrophy workout after one of them, or on its own day. Warm up first.',
    },
    {
      title: 'Your focus',
      text: 'each skill workout does more of one thing: free holds, straight arm pulls or supported holds.',
    },
    level,
    {
      title: 'Going up',
      text: 'take a harder step only when you stay within the range. Hypertrophy is there to maintain: add weight only when it is clearly too easy.',
    },
    {
      title: 'Quality',
      text: 'use the full range of motion. Film your Sets and watch them while you rest.',
    },
    deload,
    watchOut,
  ],
  credit,
  categories: Object.values(category),
  routines: [
    skill('Skill 1', [
      sets(category.unsupportedStatic, 2, 3, 4, 4, 1),
      sets(category.supportedStatic, 2, 2, 2, 2, 1),
      sets(category.straightArmDynamic, 1, 2, 2, 2, 1),
      sets(category.bentArmDynamic, 1, 2, 2, 2, 1),
    ]),
    skill('Skill 2', [
      sets(category.unsupportedStatic, 1, 2, 2, 2, 1),
      sets(category.supportedStatic, 1, 2, 2, 2, 1),
      sets(category.straightArmDynamic, 2, 3, 4, 4, 1),
      sets(category.bentArmDynamic, 1, 2, 2, 2, 1),
    ]),
    skill('Skill 3', [
      sets(category.unsupportedStatic, 2, 2, 2, 2, 1),
      sets(category.supportedStatic, 2, 3, 4, 4, 1),
      sets(category.straightArmDynamic, 1, 2, 2, 2, 1),
      sets(category.bentArmDynamic, 1, 2, 2, 2, 1),
    ]),
    hypertrophy(
      'Hypertrophy 1',
      [sets(category.verticalPull, 2, 2, 2, 2, 1), sets(category.horizontalPull, 2, 2, 2, 2, 1)],
      'everySet',
    ),
  ],
  restRules: [dayBetween('skill'), skillNextDay],
  advice: {
    other: 'front-lever-hypertrophy',
    afterOne: '5 weeks done. Skill takes time, so do it once more.',
    afterMore: {
      ask: 'Are you getting better?',
      about: 'skill',
      yes: 'Yes, another skill cycle',
      no: 'No, back to hypertrophy',
    },
  },
}

export const builtInPlans: BuiltInPlan[] = [hypertrophyPlan, skillPlan]
