// What the athlete chooses for this device only, such as the Palette. It is not in the database or
// the Export file.
import { useSyncExternalStore } from 'react'

const listeners = new Set<() => void>()
/** What web storage would not take. It holds for this visit. */
const unsaved = new Map<string, string>()

/** One choice among `values`, the first of which holds until the athlete chooses. */
export function deviceChoice<T extends string>(key: string, values: readonly [T, ...T[]]) {
  const read = (): T => {
    let stored = unsaved.get(key)
    try {
      stored ??= localStorage.getItem(key) ?? undefined
    } catch {
      // Without web storage there is nothing to read.
    }
    return values.find((value) => value === stored) ?? values[0]
  }

  const choose = (value: T) => {
    try {
      localStorage.setItem(key, value)
      unsaved.delete(key)
    } catch {
      unsaved.set(key, value)
    }
    for (const listener of listeners) listener()
  }

  return { read, choose, useValue: () => useSyncExternalStore(onDeviceChoice, read) }
}

/** Calls `listener` after any choice. Returns how to stop. */
export function onDeviceChoice(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
