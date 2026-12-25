import { useRestClock, useRestTimer } from '../data/restTimer.ts'
import { useSession } from '../data/sessions.ts'
import { useWakeLock } from '../ui/useWakeLock.ts'

/**
 * What a timer does whatever screen is showing: it keeps the screen on and says its end to a screen
 * reader. Its own component, because it follows the clock.
 */
export function RunningTimer() {
  const timer = useRestTimer()
  const view = useRestClock(timer)
  // The timer of a Session that was deleted meanwhile counts for nothing.
  const session = useSession(timer?.sessionId ?? '')
  useWakeLock(!!session && !!view && view.phase !== 'done')
  if (!session) return null
  // There from the start, so that a screen reader hears it change. It says the end only.
  return (
    <p role="status" className="sr-only">
      {view?.phase === 'done' && 'Rest done'}
    </p>
  )
}
