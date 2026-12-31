// PROTOTYPE for ticket 136, throwaway. The two built-in plans, as decided in ticket 131.
import type { MeasureType } from '../data/exercises.ts'

export type Key = 'hypertrophy' | 'skill'
export type Kind = 'skill' | 'hypertrophy'
export type Category = 'vertical' | 'horizontal' | 'unsupported' | 'supported' | 'straight' | 'bent'

const lever = ['Tuck', 'Advanced tuck', 'One leg', 'Straddle', 'Full']
export interface Example {
  name: string
  ladder?: string[]
  /** The place on the ladder that is selected first. */
  start?: number
  noWeight?: boolean
  hint?: string
}
export const examples: Record<string, Example> = {
  pullup: { name: 'Pull-up' },
  assisted: { name: 'Assisted pull-up', noWeight: true },
  lat: { name: 'Lat pulldown' },
  row: {
    name: 'Bodyweight row',
    ladder: ['Incline', 'Horizontal', 'Feet raised'],
    start: 0,
    hint: 'On a low bar or rings.',
  },
  leverRow: {
    name: 'Front lever row',
    ladder: ['Front lever lean row', ...lever],
    start: 1,
    noWeight: true,
  },
  barbell: { name: 'Barbell row' },
  dumbbell: { name: 'Dumbbell row' },
  cable: { name: 'Cable row' },
  hold: { name: 'Front lever hold', ladder: ['Scapula hold', ...lever], start: 1, noWeight: true },
  lean: { name: 'Front lever lean', noWeight: true, hint: 'On a low bar or rings.' },
  pull: { name: 'Front lever pull', ladder: ['Scapula pull', ...lever], start: 1, noWeight: true },
}

export const categories: Record<
  Category,
  {
    name: string
    about: string
    measureType: MeasureType
    min: number
    max: number
    from: string[]
  }
> = {
  unsupported: {
    name: 'Unsupported static',
    about: 'A free hold',
    measureType: 'seconds',
    min: 3,
    max: 10,
    from: ['hold'],
  },
  supported: {
    name: 'Supported static',
    about: 'A hold with some help',
    measureType: 'seconds',
    min: 10,
    max: 15,
    from: ['lean'],
  },
  straight: {
    name: 'Straight arm dynamic',
    about: 'A pull with straight arms',
    measureType: 'reps',
    min: 1,
    max: 5,
    from: ['pull'],
  },
  bent: {
    name: 'Bent arm dynamic',
    about: 'A row in the front lever',
    measureType: 'reps',
    min: 1,
    max: 5,
    from: ['leverRow'],
  },
  vertical: {
    name: 'Vertical pull',
    about: 'Pulling down from above',
    measureType: 'reps',
    min: 8,
    max: 12,
    from: ['pullup', 'assisted', 'lat'],
  },
  horizontal: {
    name: 'Horizontal pull',
    about: 'Pulling towards you',
    measureType: 'reps',
    min: 8,
    max: 12,
    from: ['row', 'leverRow', 'barbell', 'dumbbell', 'cable'],
  },
}
export const categoryOrder = Object.keys(categories) as Category[]

export interface BuiltIn {
  key: Key
  name: string
  weeks: number
  intro: string
  short: string
  text: [string, string][]
  routines: { name: string; kind: Kind; items: [Category, number[]][] }[]
}
const last: [string, string] = [
  'Last week',
  'a deload. Do 1 set of everything, and go lighter too.',
]
const watch: [string, string] = [
  'Watch out',
  'this is only pulling. Add your own push training, and be careful with extra pulling such as hard climbing.',
]
export const builtIns: Record<Key, BuiltIn> = {
  hypertrophy: {
    key: 'hypertrophy',
    name: 'Front lever hypertrophy',
    weeks: 6,
    short: 'Build the pulling muscles for the front lever.',
    intro:
      'Build the pulling muscles for the front lever. Skill work stays light, so don’t expect a longer hold yet.',
    text: [
      [
        'Your week',
        '2 days with skill first and hypertrophy after it, or 4 separate days. Leave 1 to 2 rest days between hypertrophy workouts. Warm up first.',
      ],
      [
        'Your level',
        'pick what you can do within the range in every set. If you drop below it, go easier.',
      ],
      [
        'Going up',
        'try to add a rep each week. Near the top of the range every time? Add weight or take a harder step.',
      ],
      [
        'Quality',
        'use the full range of motion. Film your skill sets and watch them while you rest.',
      ],
      last,
      watch,
    ],
    routines: [
      {
        name: 'Skill 1',
        kind: 'skill',
        items: [
          ['unsupported', [2, 2, 2, 2, 2, 1]],
          ['supported', [2, 2, 2, 2, 2, 1]],
          ['straight', [1, 2, 2, 2, 2, 1]],
          ['bent', [1, 2, 2, 2, 2, 1]],
        ],
      },
      {
        name: 'Hypertrophy 1',
        kind: 'hypertrophy',
        items: [
          ['vertical', [2, 3, 3, 4, 4, 1]],
          ['horizontal', [2, 2, 3, 3, 4, 1]],
        ],
      },
      {
        name: 'Skill 2',
        kind: 'skill',
        items: [
          ['unsupported', [1, 1, 1, 1, 1, 1]],
          ['supported', [1, 1, 1, 1, 1, 1]],
          ['straight', [2, 2, 2, 2, 2, 1]],
          ['bent', [2, 2, 2, 2, 2, 1]],
        ],
      },
      {
        name: 'Hypertrophy 2',
        kind: 'hypertrophy',
        items: [
          ['horizontal', [2, 3, 3, 4, 4, 1]],
          ['vertical', [2, 2, 3, 3, 4, 1]],
        ],
      },
    ],
  },
  skill: {
    key: 'skill',
    name: 'Front lever skill',
    weeks: 5,
    short: 'Get better at the front lever itself.',
    intro:
      'Get better at the front lever itself. It can feel like little work: that keeps you fresh for good sets.',
    text: [
      [
        'Your week',
        '3 skill workouts with at least 1 rest day in between. Do the hypertrophy workout after one of them, or on its own day. Warm up first.',
      ],
      [
        'Your focus',
        'each skill workout does more of one thing: free holds, straight arm pulls or supported holds.',
      ],
      [
        'Your level',
        'pick what you can do within the range in every set. If you drop below it, go easier.',
      ],
      [
        'Going up',
        'take a harder step only when you stay within the range. Hypertrophy is there to maintain: add weight only when it is clearly too easy.',
      ],
      ['Quality', 'use the full range of motion. Film your sets and watch them while you rest.'],
      last,
      watch,
    ],
    routines: [
      {
        name: 'Skill 1',
        kind: 'skill',
        items: [
          ['unsupported', [2, 3, 4, 4, 1]],
          ['supported', [2, 2, 2, 2, 1]],
          ['straight', [1, 2, 2, 2, 1]],
          ['bent', [1, 2, 2, 2, 1]],
        ],
      },
      {
        name: 'Skill 2',
        kind: 'skill',
        items: [
          ['unsupported', [1, 2, 2, 2, 1]],
          ['supported', [1, 2, 2, 2, 1]],
          ['straight', [2, 3, 4, 4, 1]],
          ['bent', [1, 2, 2, 2, 1]],
        ],
      },
      {
        name: 'Skill 3',
        kind: 'skill',
        items: [
          ['unsupported', [2, 2, 2, 2, 1]],
          ['supported', [2, 3, 4, 4, 1]],
          ['straight', [1, 2, 2, 2, 1]],
          ['bent', [1, 2, 2, 2, 1]],
        ],
      },
      {
        name: 'Hypertrophy 1',
        kind: 'hypertrophy',
        items: [
          ['vertical', [2, 2, 2, 2, 1]],
          ['horizontal', [2, 2, 2, 2, 1]],
        ],
      },
    ],
  },
}
export const otherKey = (key: Key): Key => (key === 'skill' ? 'hypertrophy' : 'skill')
