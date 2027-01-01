// PROTOTYPE for ticket 194, throwaway. What the bar at the top chooses, in memory and in the address.
import { useSyncExternalStore } from 'react'
import type { FloorMode } from './geometry.ts'

export const variants = {
  A: 'Magnifier',
  B: 'Handle beside it',
  C: 'Fixed cross',
  D: 'Whole line',
} as const
export type Variant = keyof typeof variants
export const floors: Record<FloorMode, string> = {
  level: 'Taken as level',
  line: 'Line to place',
  straighten: 'Turn the photo',
}
export interface Reading {
  photo: string
  drawnAt: number | undefined
  how: string
  angle: number
  seconds: number
}
interface Options {
  variant: Variant
  floor: FloorMode
  round: 1 | 5
  size: 1600 | 2048
  /** The colour of the lines. */
  ink: 'photo' | 'white'
  readings: Reading[]
}
const asked = new URLSearchParams(location.search)
let options: Options = {
  variant: (['A', 'B', 'C', 'D'] as const).find((each) => each === asked.get('variant')) ?? 'A',
  floor:
    (['level', 'line', 'straighten'] as const).find((each) => each === asked.get('floor')) ??
    'level',
  round: asked.get('round') === '5' ? 5 : 1,
  size: asked.get('size') === '2048' ? 2048 : 1600,
  ink: asked.get('ink') === 'white' ? 'white' : 'photo',
  readings: [],
}
const listeners = new Set<() => void>()
export function setOptions(change: Partial<Options>) {
  options = { ...options, ...change }
  if (location.pathname === '/pancake/measure') {
    const { variant, floor, round, size, ink } = options
    history.replaceState(
      history.state,
      '',
      `?${new URLSearchParams({ variant, floor, round: `${round}`, size: `${size}`, ink })}`,
    )
  }
  listeners.forEach((each) => each())
}
export const useOptions = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => options,
  )
export const readingsText = (readings: Reading[]) =>
  [
    'Readings:',
    ...readings.map(
      (each) =>
        `${each.photo}${each.drawnAt === undefined ? '' : ` (drawn at ${each.drawnAt}°)`}: ${each.angle.toFixed(1)}° in ${each.seconds} s, ${each.how}`,
    ),
  ].join('\n')
