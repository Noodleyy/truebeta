// The Palette and the mode: device-only state, they are not in the Export file.
import { useSyncExternalStore } from 'react'

export const palettes = ['sunset', 'pastel'] as const
export const modes = ['system', 'light', 'dark'] as const
export type Palette = (typeof palettes)[number]
export type Mode = (typeof modes)[number]

const listeners = new Set<() => void>()
/** What web storage would not take. It holds for this visit. */
const unsaved = new Map<string, string>()

// public/appearance.js reads the same keys, before the first paint.
function read<T extends string>(key: string, values: readonly [T, ...T[]]): T {
  let stored = unsaved.get(key)
  try {
    stored ??= localStorage.getItem(key) ?? undefined
  } catch {
    // Without web storage there is nothing to read.
  }
  return values.find((value) => value === stored) ?? values[0]
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
    unsaved.delete(key)
  } catch {
    unsaved.set(key, value)
  }
  for (const listener of listeners) listener()
}

export const readPalette = () => read('palette', palettes)
export const readMode = () => read('mode', modes)
export const choosePalette = (palette: Palette) => write('palette', palette)
export const chooseMode = (mode: Mode) => write('mode', mode)

export function onAppearanceChange(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

export const usePalette = () => useSyncExternalStore(onAppearanceChange, readPalette)
export const useMode = () => useSyncExternalStore(onAppearanceChange, readMode)
