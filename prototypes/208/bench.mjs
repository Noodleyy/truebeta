/* global console, performance */
// PROTOTYPE for ticket 208, throwaway. node prototypes/208/bench.mjs: how long one frame's body takes.
import { Color, Group } from 'three'
import { createGlass } from '../../src/prototype208/glass.ts'
import { stretches } from '../../src/prototype208/stretches.ts'

const colour = () => new Color(0.5, 0.5, 0.5)
const glass = createGlass(new Group())
const palette = {
  text: colour(),
  edge: colour(),
  card: colour(),
  fill: colour(),
  stretches: colour(),
  works: colour(),
  dark: false,
}
for (const stretch of stretches) {
  const { body } = stretch.scene(stretch.stills[1])
  const all = Object.fromEntries(
    Object.entries(stretch.zones).map(([k, kind]) => [k, { kind, level: 1 }]),
  )
  for (const [name, levels] of [
    ['skin', {}],
    ['with muscles', all],
  ]) {
    const draw = () => {
      glass.recolour(palette)
      glass.update(body, levels)
    }
    for (let n = 0; n < 40; n++) draw()
    const start = performance.now()
    for (let n = 0; n < 60; n++) draw()
    console.log(stretch.id, name, ((performance.now() - start) / 60).toFixed(2), 'ms')
  }
}
