// PROTOTYPE for ticket 208, throwaway. Our own words (ticket 197).
import { goodMorning, hang, tailor, type Moment, type Pose, type Scene, type V } from './figure.ts'

/** Over three points, curved. */
export type Arrow = [V, V, V]
export interface Stretch {
  id: string
  name: string
  sentence: string
  need: string
  steps: string[]
  /** The pose that goes with each step, for a figure that stands still. */
  stills: Pose[]
  /** An arrow for a still picture: where the movement goes, per step. */
  arrows: (Arrow | undefined)[]
  goodToKnow: string
  /** What the picture shows, for who cannot see it. */
  picture: string
  scene: (pose: Pose) => Scene
  moments: Moment[]
  /** From where the figure is seen at first: degrees to its side, and what is in the middle. */
  view: { turn: number; tilt: number; height: number; width: number }
  dose: {
    amount: [number, number]
    sets: [number, number]
    tempo?: string
    rest: number
    kg?: number
  }
}

const up = { s1: 4, s2: 2, s3: 0, neck: 8, head: 4 }
const lean = { s1: 46, s2: 46, s3: 47, neck: 50, head: 46 }
const round = { s1: 56, s2: 72, s3: 92, neck: 112, head: 122 }

const stand = {
  back: 0,
  s1: 0,
  s2: 0,
  s3: 0,
  neck: 6,
  head: 2,
  handX: 0.1,
  handY: -0.53,
  handZ: 0.06,
  weight: 0,
  camH: 0.98,
  camW: 3,
}
const hung = {
  back: 0.2,
  s1: 112,
  s2: 130,
  s3: 148,
  neck: 160,
  head: 165,
  handX: -0.03,
  handY: -0.545,
  handZ: 0.03,
  weight: 0,
  camH: 0.66,
  camW: 2.1,
}
const pulled = { ...hung, s1: 134, s2: 150, s3: 164, neck: 172, head: 176 }

export const stretches: Stretch[] = [
  {
    id: 'good-morning',
    name: 'Pancake good morning',
    sentence: 'Sit with your legs wide and lean forward.',
    need: 'a light weight, or none at first.',
    steps: [
      'Sit with your legs wide and straight. Hold the weight behind your head.',
      'Lean forward with a straight back, as far as you can.',
      'Let your back round and your head drop. Stay there for a moment.',
      'Straighten your back and come up.',
    ],
    stills: [up, lean, round, lean],
    arrows: [
      undefined,
      [
        [0, 1.02, 0.02],
        [0, 1.0, 0.45],
        [0, 0.72, 0.66],
      ],
      [
        [0, 0.62, 0.55],
        [0, 0.56, 0.74],
        [0, 0.36, 0.8],
      ],
      [
        [0, 0.7, 0.66],
        [0, 1.0, 0.5],
        [0, 1.03, 0.08],
      ],
    ],
    goodToKnow: 'Reach forward, not down. Too hard? Sit on something higher.',
    picture:
      'A figure sits on the floor with straight legs wide apart and a small weight behind its head. It leans forward with a straight back, rounds its back until its head is just above the floor, and comes up again.',
    scene: goodMorning,
    moments: [
      { pose: up, takes: 0, step: 0 },
      { pose: up, takes: 1, step: 0 },
      { pose: lean, takes: 2, step: 1 },
      { pose: round, takes: 1.2, step: 2 },
      { pose: round, takes: 2, step: 2 },
      { pose: lean, takes: 1, step: 3 },
      { pose: up, takes: 1.4, step: 3 },
    ],
    view: { turn: 52, tilt: 16, height: 0.38, width: 2 },
    dose: { amount: [6, 6], sets: [3, 4], tempo: '3220', rest: 75, kg: 5 },
  },
  {
    id: 'tailor',
    name: "Tailor's pose",
    sentence: 'Sit against a wall, soles together, and let your knees drop.',
    need: 'a wall, and two light weights. Or no weights at first.',
    steps: [
      'Sit with your back against a wall. Put the soles of your feet together and pull them close.',
      'Put a weight on each knee and hold it there.',
      'Let your knees sink slowly, as far as they go. Stay there for a moment.',
      'Bring your knees up again.',
    ],
    stills: [
      { knees: 46, weight: 0 },
      { knees: 46, weight: 1 },
      { knees: 2, weight: 1 },
      { knees: 46, weight: 1 },
    ],
    arrows: [
      undefined,
      undefined,
      [
        [0.62, 0.56, 0],
        [0.74, 0.44, 0],
        [0.74, 0.22, 0],
      ],
      [
        [0.74, 0.22, 0],
        [0.74, 0.44, 0],
        [0.62, 0.56, 0],
      ],
    ],
    goodToKnow:
      'Keep your heels together. Take just enough weight to go a little deeper. Do your knees touch the floor? Sit on something higher and raise your feet as much.',
    picture:
      'A figure sits upright against a wall with the soles of its feet together and a small weight on each knee. Its knees sink out to the sides, almost to the floor, and come up again.',
    scene: tailor,
    moments: [
      { pose: { knees: 46, weight: 1 }, takes: 0, step: 1 },
      { pose: { knees: 46, weight: 1 }, takes: 1, step: 1 },
      { pose: { knees: 2, weight: 1 }, takes: 2, step: 2 },
      { pose: { knees: 2, weight: 1 }, takes: 3, step: 2 },
      { pose: { knees: 46, weight: 1 }, takes: 1.2, step: 3 },
    ],
    view: { turn: 26, tilt: 16, height: 0.41, width: 1.75 },
    dose: { amount: [8, 8], sets: [3, 4], tempo: '2310', rest: 60, kg: 5 },
  },
  {
    id: 'hang',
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
    arrows: [
      undefined,
      [
        [0, 1.3, 0.1],
        [0, 1.25, 0.55],
        [0, 0.85, 0.7],
      ],
      [
        [0, 0.75, 0.55],
        [0, 0.55, 0.55],
        [0, 0.3, 0.55],
      ],
      undefined,
    ],
    goodToKnow:
      'You hardly see it move, but you feel the front of your hips work. Come up slowly, or you may get dizzy.',
    picture:
      'A figure stands with straight legs wide apart, each foot on a block. It hangs forward from the hips with a small weight in its hands, between the blocks, and pulls itself a little deeper.',
    scene: hang,
    moments: [
      { pose: hung, takes: 0, step: 3 },
      { pose: pulled, takes: 1.5, step: 2 },
      { pose: pulled, takes: 3.5, step: 2 },
      { pose: hung, takes: 1.5, step: 3 },
      { pose: hung, takes: 3.5, step: 3 },
    ],
    view: { turn: 52, tilt: 12, height: 0.66, width: 2 },
    dose: { amount: [3, 6], sets: [2, 3], rest: 90 },
  },
]
export const stretchNamed = (name: string) => stretches.find((each) => each.name === name)
