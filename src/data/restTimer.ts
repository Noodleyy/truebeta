// The Rest timer is device-only state: it never goes into the database or the Export file
// (docs/screens.md). Only its start is kept, and the rest is worked out from the clock.
import { useSyncExternalStore } from 'react'
import type { Range } from './routines.ts'
import { useNow } from './useNow.ts'

export interface RestTimer {
  /** The Set that started it. */
  sessionId: string
  sessionExerciseId: string
  set: number
  startedAt: number
  /** In seconds. */
  rest: Range
}

const key = 'rest-timer'
const listeners = new Set<() => void>()
/** Without web storage the timer only holds for this visit. */
let unstored: string | null = null

function readRaw() {
  try {
    return localStorage.getItem(key)
  } catch {
    return unstored
  }
}

function writeRaw(raw: string | null) {
  unstored = raw
  try {
    if (raw === null) localStorage.removeItem(key)
    else localStorage.setItem(key, raw)
  } catch {
    // Kept in `unstored`.
  }
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

/** Starts the rest after a Set, over one that runs. Without a rest it only stops that one. */
export function restAfter(set: Omit<RestTimer, 'startedAt' | 'rest'>, rest: Range | undefined) {
  if (rest && rest.max > 0) restoreRestTimer({ ...set, rest, startedAt: Date.now() })
  else stopRestTimer()
}

export const restoreRestTimer = (timer: RestTimer) => writeRaw(JSON.stringify(timer))

export const stopRestTimer = () => writeRaw(null)

const parse = (raw: string | null) => (raw === null ? undefined : (JSON.parse(raw) as RestTimer))

let mutes = 0

/** Mutes the Timer signals of a running rest, while a Hold timer shows. Returns how to end that. */
export function muteRestSignals() {
  mutes += 1
  return () => void (mutes -= 1)
}

export const restSignalsMuted = () => mutes > 0

/**
 * When a rest gets to its minimum ("go") and to its maximum ("finished"). No "go" for a single rest
 * value, nor for a range that starts at 0: that is the moment of the tap.
 */
export function restSignalTimes({ startedAt, rest: { min, max } }: RestTimer) {
  return {
    go: min > 0 && min < max ? startedAt + min * 1000 : undefined,
    finished: startedAt + max * 1000,
  }
}

/** The one that runs or has just ended, until it is closed. */
export function useRestTimer(): RestTimer | undefined {
  return parse(useSyncExternalStore(subscribe, readRaw))
}

/** Whether this Set started the timer. */
export const startedBy = (
  timer: RestTimer | undefined,
  sessionId: string,
  sessionExerciseId: string,
  set: number,
): timer is RestTimer =>
  timer?.sessionId === sessionId &&
  timer.sessionExerciseId === sessionExerciseId &&
  timer.set === set

/** Stops the timer if this Set started it, and gives it, so that it can be brought back. */
export function takeRestTimerOf(sessionId: string, sessionExerciseId: string, set: number) {
  const timer = parse(readRaw())
  if (!startedBy(timer, sessionId, sessionExerciseId, set)) return undefined
  stopRestTimer()
  return timer
}

/**
 * `resting` until the lower end of the rest, `ready` until the upper end, then `done`. A single
 * rest value has no `ready`.
 */
function restAt({ startedAt, rest }: RestTimer, now: number) {
  const passed = Math.min(Math.max(0, (now - startedAt) / 1000), rest.max)
  const phase = passed >= rest.max ? 'done' : passed >= rest.min ? 'ready' : 'resting'
  return {
    phase,
    /** Whole seconds to the end that is being counted to. */
    left: Math.ceil((phase === 'resting' ? rest.min : rest.max) - passed),
    /** Of the whole rest, from 0 to 1. */
    passed: passed / rest.max,
  } as const
}

/** Follows the clock while there is a timer. */
export function useRestClock(timer: RestTimer | undefined) {
  const now = useNow(timer?.startedAt)
  return timer && restAt(timer, now)
}
