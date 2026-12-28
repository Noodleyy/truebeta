import { restSignalsHeldBack, useRestClock, useRestTimer } from '../data/restTimer.ts'
import { useSession } from '../data/sessions.ts'
import { useTimerSignalAt } from '../data/useTimerSignalAt.ts'
import { useWakeLock } from '../ui/useWakeLock.ts'

/**
 * What a timer does whatever screen is showing: it keeps the screen on, gives the Timer signals of a
 * rest and says its end to a screen reader. Its own component, because it follows the clock.
 */
export function RunningTimer() {
  const timer = useRestTimer()
  const view = useRestClock(timer)
  // The timer of a Session that was deleted meanwhile counts for nothing.
  const session = useSession(timer?.sessionId ?? '')
  useWakeLock(!!session && !!view && view.phase !== 'done')
  const { min, max } = (session && timer?.rest) || {}
  const after = (seconds: number | undefined) =>
    seconds === undefined ? undefined : timer!.startedAt + seconds * 1000
  // A range that starts at 0 gives no "go": that is the moment of the tap. Nor does a single value.
  useTimerSignalAt('go', min && min !== max ? after(min) : undefined, restSignalsHeldBack)
  useTimerSignalAt('finished', after(max), restSignalsHeldBack)
  if (!session) return null
  // There from the start, so that a screen reader hears it change. It says the end only.
  return (
    <p role="status" className="sr-only">
      {view?.phase === 'done' && 'Rest done'}
    </p>
  )
}
