// PROTOTYPE for ticket 208, throwaway. What the bar at the top chooses, in memory and in the address.
import { useSyncExternalStore } from 'react'

export const styles = {
  '1': { name: 'Glass', idea: 'The muscles glow inside a clear body.' },
  '2': { name: 'Lines', idea: 'A real stick figure. Only what matters is thick.' },
  '3': { name: 'Holds', idea: 'Built from climbing holds. The coloured ones matter.' },
  '4': { name: 'Muscles', idea: 'A trained body, each muscle painted where it is.' },
  '5': { name: 'Bands', idea: 'Elastic bands that tighten and light up.' },
  D: { name: 'As it was', idea: 'The figure of variant D.' },
} as const
export type Style = keyof typeof styles
export const styleKeys = ['1', '2', '3', '4', '5', 'D'] as const satisfies Style[]
export const motions = { plays: 'Moves at once', waits: 'Waits for Play' } as const
type Motion = keyof typeof motions
export const dumbbellWays = { upright: 'Upright', flat: 'Lying flat' } as const
type DumbbellWay = keyof typeof dumbbellWays
interface Options {
  figure: Style
  motion: Motion
  /** On the knees, in the tailor's pose. */
  dumbbells: DumbbellWay
}
const asked = new URLSearchParams(location.search)
const pick = <T extends string>(from: readonly T[], name: string, otherwise: T) =>
  from.find((each) => each === asked.get(name)) ?? otherwise
let options: Options = {
  figure: pick(styleKeys, 'figure', '1'),
  motion: pick(['plays', 'waits'], 'motion', 'plays'),
  dumbbells: pick(['upright', 'flat'], 'dumbbells', 'upright'),
}
const listeners = new Set<() => void>()
export const optionsQuery = () => `?${new URLSearchParams({ ...options })}`
export const flatDumbbells = () => options.dumbbells === 'flat'
export function setOptions(change: Partial<Options>) {
  options = { ...options, ...change }
  if (location.pathname.startsWith('/pancake'))
    history.replaceState(history.state, '', optionsQuery())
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
