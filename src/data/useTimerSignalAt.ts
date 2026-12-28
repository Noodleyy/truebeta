// When a timer gives its Timer signal: at the moment it gets there by itself, and never late
// (docs/screens.md).
import { useEffect } from 'react'
import { timerSignal, type TimerSignal } from './timerSignals.ts'

/** A timeout that the browser held back longer than this gives nothing. */
const tooLate = 1000

/**
 * Gives `signal` when the clock reaches `at`, unless `heldBack` says no then. Nothing for a moment
 * that has passed, so none on coming back or after a reload, and nothing while the app is hidden.
 */
export function useTimerSignalAt(
  signal: TimerSignal,
  at: number | undefined,
  heldBack?: () => boolean,
) {
  useEffect(() => {
    if (at === undefined) return
    let timeout: ReturnType<typeof setTimeout> | undefined
    const wait = () => {
      clearTimeout(timeout)
      const left = at - Date.now()
      if (document.visibilityState !== 'visible' || left <= 0) return
      timeout = setTimeout(() => {
        if (document.visibilityState === 'visible' && Date.now() - at <= tooLate && !heldBack?.())
          timerSignal(signal)
      }, left)
    }
    wait()
    // A hidden app drops the timeout, so that it cannot come late on the way back.
    document.addEventListener('visibilitychange', wait)
    return () => {
      clearTimeout(timeout)
      document.removeEventListener('visibilitychange', wait)
    }
  }, [signal, at, heldBack])
}
