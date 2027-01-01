// PROTOTYPE for ticket 208, throwaway. What the bar at the top chooses, in memory and in the address.
import { useSyncExternalStore } from 'react'

export const variants = {
  A: '3D with three.js',
  B: '3D, our own drawing',
  C: 'Flat picture per step',
} as const
export type Variant = keyof typeof variants
export const buttons = { words: '“How to”', icon: 'i icon', picture: 'Small picture' } as const
type ButtonStyle = keyof typeof buttons
export const motions = { plays: 'Moves at once', waits: 'Waits for Play' } as const
type Motion = keyof typeof motions
interface Options {
  variant: Variant
  button: ButtonStyle
  motion: Motion
}
const asked = new URLSearchParams(location.search)
const pick = <T extends string>(from: Record<T, string>, name: string, otherwise: T) =>
  (Object.keys(from) as T[]).find((each) => each === asked.get(name)) ?? otherwise
let options: Options = {
  variant: pick(variants, 'variant', 'A'),
  button: pick(buttons, 'button', 'words'),
  motion: pick(motions, 'motion', 'plays'),
}
const listeners = new Set<() => void>()
export const optionsQuery = () => `?${new URLSearchParams({ ...options })}`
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
