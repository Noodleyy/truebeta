// PROTOTYPE for ticket 208, throwaway. Our own words (ticket 197).
import {
  hang,
  jefferson,
  pancake,
  pike,
  tailor,
  type Moment,
  type Pose,
  type Scene,
} from './figure.ts'

/** A part of the body that a stretch is about. */
export type Zone = 'inner' | 'back' | 'spine' | 'hips' | 'shoulders'
export type Kind = 'stretches' | 'works'
export const zoneNames: Record<Zone, string> = {
  inner: 'the inside of your legs',
  back: 'the back of your legs',
  spine: 'your back',
  hips: 'the front of your hips',
  shoulders: 'your shoulders and upper back',
}
export interface Stretch {
  id: string
  name: string
  sentence: string
  need: string
  steps: string[]
  /** The pose that goes with each step, for a figure that stands still. */
  stills: Pose[]
  /** Where it leads to later on, with its pose. */
  goal?: { title: string; text: string; pose: Pose }
  /** What is stretched, and what works. How much is in the pose: `deep` and `active`, from 0 to 1. */
  zones: Partial<Record<Zone, Kind>>
  goodToKnow: string
  /** What the picture shows, for who cannot see it. */
  picture: string
  scene: (pose: Pose) => Scene
  moments: Moment[]
  /** From where the figure is seen at first: degrees to its side, and what is in the middle. */
  view: { turn: number; tilt: number; height: number; width: number; z?: number }
  dose: {
    amount: [number, number]
    sets: [number, number]
    tempo?: string
    rest: number
    kg?: number
  }
}

const up = { deep: 0, active: 0, s1: 4, s2: 2, s3: 0, neck: 8, head: 4, behind: 1, weight: 1 }
const lean = { ...up, deep: 0.65, s1: 46, s2: 46, s3: 47, neck: 50, head: 46 }
const round = { ...up, deep: 1, s1: 56, s2: 74, s3: 95, neck: 114, head: 122 }
const flat = { ...up, deep: 1, s1: 82, s2: 90, s3: 91, neck: 86, head: 76 }

// Without a weight and with the arms to the front: the answers of the flowchart.
const reach = { behind: 0, weight: 0, x: 0.16, y: 0.045, z: 1.05 }
export const pancakes = {
  cannot: {
    ...reach,
    deep: 0.3,
    s1: -20,
    s2: -6,
    s3: 14,
    neck: 26,
    head: 14,
    x: 0.3,
    y: 0.16,
    z: 0.42,
  },
  lean: { ...reach, deep: 0.7, s1: 30, s2: 52, s3: 76, neck: 92, head: 92, z: 0.85 },
  head: { ...round, ...reach },
  chest: { ...flat, ...reach },
} satisfies Record<string, Pose>
export const kneesUp: Pose = { knees: 34, weight: 0, none: 1, deep: 0.8 }
export const kneesDown: Pose = { knees: -4, weight: 0, none: 1, deep: 0.5 }

const stand = {
  deep: 0,
  active: 0,
  weight: 1,
  big: 1,
  back: 0,
  s1: 0,
  s2: 0,
  s3: 0,
  neck: 6,
  head: 2,
  handX: -0.05,
  handY: -0.5,
  handZ: 0.15,
  camH: 1,
  camW: 3,
}
const hung = {
  deep: 0.75,
  active: 0,
  weight: 1,
  big: 1,
  back: 0.2,
  s1: 112,
  s2: 130,
  s3: 148,
  neck: 160,
  head: 165,
  handX: -0.04,
  handY: -0.545,
  handZ: 0.03,
  camH: 0.68,
  camW: 2.1,
}
const pulled = { ...hung, deep: 1, active: 1, s1: 134, s2: 150, s3: 164, neck: 172, head: 176 }

const tall = {
  ...stand,
  back: 0.02,
  handX: -0.07,
  handY: -0.52,
  handZ: 0.14,
  weight: 1,
  camH: 1,
  camW: 3.15,
}
const rolling = {
  ...tall,
  deep: 0.5,
  back: 0.08,
  s1: 14,
  s2: 46,
  camH: 0.9,
  camW: 2.8,
  s3: 86,
  neck: 122,
  head: 138,
}
const rolled = {
  ...tall,
  deep: 1,
  active: 1,
  back: 0.19,
  s1: 106,
  s2: 132,
  camH: 0.78,
  camW: 2.5,
  s3: 156,
  neck: 168,
  head: 172,
}

const pikeUp = {
  deep: 0,
  active: 0,
  back: 0,
  s1: 0,
  s2: 0,
  s3: 0,
  neck: 8,
  head: 4,
  behind: 1,
  weight: 1,
  camH: 0.87,
  camW: 2.85,
}
const pikeLean = {
  ...pikeUp,
  deep: 0.7,
  camH: 0.72,
  camW: 2.4,
  back: 0.17,
  s1: 82,
  s2: 80,
  s3: 80,
  neck: 84,
  head: 78,
}
const pikeRound = {
  ...pikeUp,
  deep: 1,
  active: 1,
  camH: 0.64,
  camW: 2.2,
  back: 0.2,
  s1: 106,
  s2: 130,
  s3: 152,
  neck: 164,
  head: 170,
}

const down = {
  deep: 0.8,
  active: 0,
  s1: 64,
  s2: 82,
  s3: 96,
  neck: 106,
  head: 108,
  behind: 0,
  small: 1,
  x: 0.17,
  y: 0.04,
  z: 1.02,
}
const lifted = {
  ...down,
  active: 1,
  deep: 0.9,
  s1: 66,
  s2: 82,
  s3: 92,
  neck: 98,
  head: 98,
  y: 0.15,
  z: 1.03,
}

const sat = {
  deep: 0,
  active: 0,
  s1: 24,
  s2: 32,
  s3: 38,
  neck: 30,
  head: 16,
  behind: 0,
  x: 0.17,
  y: 0.03,
  z: 0.46,
  legs: 0,
}
const legsUp = { ...sat, active: 1, legs: 15 }

export const stretches: Stretch[] = [
  {
    id: 'tailor',
    zones: { inner: 'stretches' },
    name: "Tailor's pose",
    sentence: 'Sit against a wall, soles together, and let your knees drop.',
    need: 'a wall, and two light weights. Or no weights at first.',
    steps: [
      'Sit with your back against a wall. Put the soles of your feet together and pull them close.',
      'Stand a weight upright on each knee and hold it there.',
      'Let your knees sink slowly, as far as they go. Stay there for a moment.',
      'Bring your knees up again.',
    ],
    stills: [
      { knees: 40, weight: 0, deep: 0.25 },
      { knees: 40, weight: 1, deep: 0.25 },
      { knees: 2, weight: 1, deep: 1 },
      { knees: 40, weight: 1, deep: 0.25 },
    ],
    goodToKnow:
      'Keep your heels together. Take just enough weight to go a little deeper. Do your knees touch the floor? Sit on something higher and raise your feet as much.',
    picture:
      'A figure sits upright against a wall with the soles of its feet together and a small dumbbell on each knee. Its knees sink out to the sides, almost to the floor, and come up again.',
    scene: tailor,
    moments: [
      { pose: { knees: 40, weight: 1, deep: 0.25 }, takes: 0, step: 1 },
      { pose: { knees: 40, weight: 1, deep: 0.25 }, takes: 1, step: 1 },
      { pose: { knees: 2, weight: 1, deep: 1 }, takes: 2, step: 2 },
      { pose: { knees: 2, weight: 1, deep: 1 }, takes: 3, step: 2 },
      { pose: { knees: 40, weight: 1, deep: 0.25 }, takes: 1.2, step: 3 },
    ],
    view: { turn: 26, tilt: 16, height: 0.41, width: 1.75 },
    dose: { amount: [8, 8], sets: [3, 4], tempo: '2310', rest: 60, kg: 5 },
  },
  {
    id: 'pike',
    zones: { back: 'stretches', hips: 'works' },
    name: 'Standing pike good morning',
    sentence: 'Stand with straight legs and bend forward.',
    need: 'a light weight, or none at first.',
    steps: [
      'Stand with your feet under your hips and your legs straight. Hold the weight behind your neck.',
      'Push your hips back and lean forward with a straight back, as far as it stays straight.',
      'Then let your back round and your head drop. Stay there for a moment.',
      'Come up the same way.',
    ],
    stills: [pikeUp, pikeLean, pikeRound, pikeUp],
    goodToKnow:
      'Keep your weight on the front of your feet. Does holding it behind your neck hurt? Hold it in front of you.',
    picture:
      'A figure stands with straight legs and a small weight behind its neck. It leans forward from the hips with a straight back, lets its back round and its head drop, and comes up again.',
    scene: pike,
    moments: [
      { pose: pikeUp, takes: 0, step: 0 },
      { pose: pikeUp, takes: 0.8, step: 0 },
      { pose: pikeLean, takes: 1.4, step: 1 },
      { pose: pikeRound, takes: 1, step: 2 },
      { pose: pikeRound, takes: 3, step: 2 },
      { pose: pikeUp, takes: 1.4, step: 3 },
    ],
    view: { turn: 62, tilt: 10, height: 0.82, width: 2.7 },
    dose: { amount: [8, 8], sets: [3, 4], tempo: '2310', rest: 75, kg: 5 },
  },
  {
    id: 'jefferson',
    zones: { spine: 'stretches', back: 'stretches', hips: 'works' },
    name: 'Straddle Jefferson curl',
    sentence: 'Stand with your legs wide and slowly roll down.',
    need: 'something low and sturdy to stand on, and a light weight.',
    steps: [
      'Stand tall, your feet a bit wider than your shoulders. Let the weight hang from straight arms.',
      'Tuck your chin and roll down slowly, from your neck to your low back.',
      'Hang at the bottom for a moment and pull yourself a little deeper.',
      'Roll up again slowly, your head last.',
    ],
    stills: [tall, rolling, rolled, tall],
    goodToKnow: 'In this one a round back is the idea. Keep your toes on the step too.',
    picture:
      'A figure stands on a low bench with its legs wide and a small weight in its hands. It rolls down bit by bit from the neck until the weight hangs at its feet, and rolls up again.',
    scene: jefferson,
    moments: [
      { pose: tall, takes: 0, step: 0 },
      { pose: tall, takes: 0.8, step: 0 },
      { pose: rolling, takes: 2.5, step: 1 },
      { pose: rolled, takes: 3.5, step: 1 },
      { pose: rolled, takes: 2, step: 2 },
      { pose: rolling, takes: 2, step: 3 },
      { pose: tall, takes: 2, step: 3 },
    ],
    view: { turn: 52, tilt: 10, height: 0.95, width: 2.9 },
    dose: { amount: [5, 5], sets: [3, 4], tempo: '6240', rest: 90, kg: 5 },
  },
  {
    id: 'good-morning',
    zones: { inner: 'stretches', back: 'stretches' },
    name: 'Pancake good morning',
    sentence: 'Sit with your legs wide and lean forward.',
    need: 'a light weight, or none at first.',
    steps: [
      'Sit with your legs wide and straight. Hold the weight behind your neck.',
      'Lean forward with a straight back, as far as you can.',
      'Only then let your back round and your head drop, to get a little deeper. Stay there for a moment.',
      'Straighten your back and come up.',
    ],
    stills: [up, lean, round, up],
    goal: {
      title: 'The goal: a flat back',
      text: 'The deeper you get, the less you round. In the end your chest and belly lie on the floor and your back stays flat.',
      pose: flat,
    },
    goodToKnow: 'Reach forward, not down. Too hard? Sit on something higher.',
    picture:
      'A figure sits on the floor with straight legs wide apart and a small weight behind its neck. It leans forward with a straight back, rounds its back until its head is at the floor, and comes up again.',
    scene: pancake,
    moments: [
      { pose: up, takes: 0, step: 0 },
      { pose: up, takes: 0.8, step: 0 },
      { pose: lean, takes: 2, step: 1 },
      { pose: round, takes: 1.2, step: 2 },
      { pose: round, takes: 2, step: 2 },
      { pose: lean, takes: 1, step: 3 },
      { pose: up, takes: 1.4, step: 3 },
    ],
    view: { turn: 52, tilt: 16, height: 0.36, width: 2.15, z: 0.28 },
    dose: { amount: [6, 6], sets: [3, 4], tempo: '3220', rest: 75, kg: 5 },
  },
  {
    id: 'straight-arm',
    zones: { inner: 'stretches', back: 'stretches', shoulders: 'works' },
    name: 'Pancake straight arm lifts',
    sentence: 'Fold forward and lift small weights just off the floor.',
    need: 'two very light weights, such as half a kilo each.',
    steps: [
      'Sit with your legs wide and fold forward as far as you can. Stretch your arms out in front of you, the weights on the floor.',
      'Lift the weights just off the floor with straight arms. Hold for 5 seconds.',
      'Put them down and relax for 5 seconds, still folded forward.',
    ],
    stills: [down, lifted, down],
    goodToKnow:
      'Reach forward, not up: a hand’s width off the floor is enough. Too easy? Put your feet on something low.',
    picture:
      'A figure lies folded forward between its wide legs, its arms stretched out with a very small weight in each hand. It lifts the weights just off the floor and puts them down again.',
    scene: pancake,
    moments: [
      { pose: down, takes: 0, step: 2 },
      { pose: lifted, takes: 1, step: 1 },
      { pose: lifted, takes: 4, step: 1 },
      { pose: down, takes: 1, step: 2 },
      { pose: down, takes: 4, step: 2 },
    ],
    view: { turn: 52, tilt: 20, height: 0.16, width: 2.1, z: 0.45 },
    dose: { amount: [3, 3], sets: [3, 4], rest: 75, kg: 0.5 },
  },
  {
    id: 'hang',
    zones: { inner: 'stretches', back: 'stretches', hips: 'works' },
    name: 'Standing pancake hang',
    sentence: 'Hang forward with your legs wide and pull yourself deeper.',
    need: 'two sturdy things to stand on that cannot slide or tip, and a light weight, or none.',
    steps: [
      'Stand with one foot on each, your legs wide and straight, your toes turned out a little.',
      'Bend forward from your hips and hang.',
      'Pull yourself towards the floor for 5 seconds, with your hips, not your arms.',
      'Relax for 5 seconds and just hang. Then pull again.',
    ],
    stills: [stand, hung, pulled, hung],
    goodToKnow:
      'You hardly see it move, but you feel the front of your hips work. Come up slowly, or you may get dizzy.',
    picture:
      'A figure stands with straight legs wide apart, each foot on a block. It hangs forward from the hips with a dumbbell in its hands, between the blocks, and pulls itself a little deeper.',
    scene: hang,
    moments: [
      { pose: hung, takes: 0, step: 3 },
      { pose: pulled, takes: 1.5, step: 2 },
      { pose: pulled, takes: 3.5, step: 2 },
      { pose: hung, takes: 1.5, step: 3 },
      { pose: hung, takes: 3.5, step: 3 },
    ],
    view: { turn: 52, tilt: 12, height: 0.68, width: 2.1 },
    dose: { amount: [3, 6], sets: [2, 3], rest: 90 },
  },
  {
    id: 'lifts',
    zones: { hips: 'works' },
    name: 'Pancake lifts',
    sentence: 'Sit with your legs wide and lift them.',
    need: 'nothing.',
    steps: [
      'Sit with your legs wide and straight. Put your hands on the floor in front of you, between your legs.',
      'Press your hands down and lift both legs. Hold for 3 seconds.',
      'Lower them slowly.',
    ],
    stills: [sat, legsUp, sat],
    goodToKnow:
      'Hands closer to you is easier, further away is harder. Cramp is normal: put your legs down for a moment.',
    picture:
      'A figure sits with straight legs wide apart and its hands on the floor between them. It lifts both legs off the floor, holds them there and lowers them slowly.',
    scene: pancake,
    moments: [
      { pose: sat, takes: 0, step: 0 },
      { pose: sat, takes: 0.8, step: 0 },
      { pose: legsUp, takes: 1, step: 1 },
      { pose: legsUp, takes: 3, step: 1 },
      { pose: sat, takes: 1.4, step: 2 },
    ],
    view: { turn: 40, tilt: 14, height: 0.34, width: 2 },
    dose: { amount: [6, 6], sets: [2, 3], tempo: '1013', rest: 60 },
  },
]
export const stretchNamed = (name: string) => stretches.find((each) => each.name === name)
export const stretchWith = (id: string) => stretches.find((each) => each.id === id)!
