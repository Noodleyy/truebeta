import { Color, Group, Mesh } from 'three'
import { describe, expect, it } from 'vitest'
import { stretches } from '../../data/stretches.ts'
import { createGlass } from './glass.ts'
import { levelsOf, type Levels } from './levels.ts'
import { answerPoses, figures } from './poses.ts'
import { poseAt, startOf, type Scene } from './skeleton.ts'

const grey = () => new Color(0.5, 0.5, 0.5)
const palette = {
  text: grey(),
  edge: grey(),
  card: grey(),
  fill: grey(),
  stretches: grey(),
  works: grey(),
  dark: false,
}

/** Builds the body and its muscles as the stage does, and says how many shapes came out whole. */
function build(scene: Scene, levels: Levels) {
  const group = new Group()
  const glass = createGlass(group)
  glass.recolour(palette)
  glass.update(scene.body, levels)
  const shapes = group.children.filter((each): each is Mesh => each instanceof Mesh)
  for (const { geometry } of shapes)
    expect([...geometry.getAttribute('position').array].every(Number.isFinite)).toBe(true)
  expect(shapes[0]!.geometry.drawRange.count).toBeGreaterThan(0)
  return shapes.length
}
/** The skin is two shapes: its depth and its glass. Every further one is a muscle. */
const skinOnly = 2

const moving = [
  'tailors-pose',
  'pike-good-morning',
  'jefferson-curl',
  'pancake-good-morning',
  'straight-arm-lifts',
  'pancake-hang',
  'pancake-lifts',
]

it('has a figure for seven stretches, and for no other', () => {
  expect(stretches.map(({ id }) => id).filter((id) => figures[id])).toEqual(
    expect.arrayContaining(moving),
  )
  expect(Object.keys(figures).sort()).toEqual([...moving].sort())
})

describe.each(moving)('the figure of %s', (id) => {
  const figure = figures[id]!
  const { steps } = stretches.find((each) => each.id === id)!

  it('has a pose for every step of the text, and moves through all of them', () => {
    expect(figure.stills).toHaveLength(steps.length)
    expect(new Set(figure.moments.map(({ step }) => step))).toEqual(new Set(steps.keys()))
  })

  it('can be drawn in every pose, with muscles', () => {
    const poses = [...figure.stills, ...(figure.goal ? [figure.goal.pose] : [])]
    for (const pose of poses)
      expect(build(figure.scene(pose), levelsOf(figure.zones, pose))).toBeGreaterThan(skinOnly)
  })

  it('shows both what stretches and what works', () => {
    const shown = figure.moments.flatMap(({ pose }) => Object.values(levelsOf(figure.zones, pose)))
    expect(new Set(shown.map(({ kind }) => kind))).toEqual(new Set(['stretches', 'works']))
  })
})

it.each(Object.entries(answerPoses))('draws the answer %s without muscles', (_, answer) => {
  expect(build(answer.scene(answer.pose), {})).toBe(skinOnly)
})

it('shows a muscle that stretches and works as what it does more', () => {
  const zones = { stretched: ['spine'], working: ['spine', 'seat'] } as const
  expect(levelsOf(zones, { deep: 1, active: 0 }).spine).toEqual({ kind: 'stretches', level: 1 })
  expect(levelsOf(zones, { deep: 0.3, active: 1 }).spine).toEqual({ kind: 'works', level: 1 })
  expect(levelsOf(zones, { deep: 1, active: 0 }).seat).toEqual({ kind: 'works', level: 0 })
})

it('does not show a straight back as stretched', () => {
  const zones = { stretched: ['back', 'spine'], working: [] } as const
  const levels = levelsOf(zones, { deep: 0.7, rounding: 0.1 })
  expect([levels.back?.level, levels.spine?.level]).toEqual([0.7, 0.1])
})

it('goes from pose to pose, and round again', () => {
  const moments = [
    { pose: { knees: 0 }, takes: 0, step: 0 },
    { pose: { knees: 10 }, takes: 2, step: 1 },
    { pose: { knees: 0 }, takes: 2, step: 2 },
  ]
  expect(poseAt(moments, 1)).toEqual({ pose: { knees: 5 }, step: 1 })
  expect(poseAt(moments, 5)).toEqual({ pose: { knees: 5 }, step: 1 })
  expect(startOf(moments, 2)).toBe(2)
})
