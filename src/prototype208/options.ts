// PROTOTYPE for ticket 208, throwaway. What the bar at the top chooses, in memory and in the address.
import { useSyncExternalStore } from 'react'

/** It moves at once. `waits` is only for the checks. */
type Motion = 'plays' | 'waits'
export const dumbbellWays = { upright: 'Upright', flat: 'Lying flat' } as const
type DumbbellWay = keyof typeof dumbbellWays
interface Options {
  motion: Motion
  /** On the knees, in the tailor's pose. */
  dumbbells: DumbbellWay
}
const asked = new URLSearchParams(location.search)
const pick = <T extends string>(from: readonly T[], name: string, otherwise: T) =>
  from.find((each) => each === asked.get(name)) ?? otherwise
let options: Options = {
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
