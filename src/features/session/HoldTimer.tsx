import { clsx } from 'clsx'
import { Check } from 'lucide-react'
import { useEffect } from 'react'
import { holdBackRestSignals, stopRestTimer } from '../../data/restTimer.ts'
import { useNow } from '../../data/useNow.ts'
import { useTimerSignalAt } from '../../data/useTimerSignalAt.ts'
import { TapScreen } from '../../ui/TapScreen.tsx'
import { useWakeLock } from '../../ui/useWakeLock.ts'

/** The seconds to take position. */
const leadIn = 5

/**
 * `lead` while the athlete takes position, `holding` until the target, then `target`. `seconds` is
 * what is left of the lead-in, and after it the whole seconds held.
 */
function holdAt(startedAt: number, target: number, now: number) {
  const passed = Math.max(0, (now - startedAt) / 1000)
  if (passed < leadIn) return { phase: 'lead', seconds: Math.ceil(leadIn - passed) } as const
  const seconds = Math.floor(passed - leadIn)
  return { phase: seconds >= target ? 'target' : 'holding', seconds } as const
}

/**
 * The Hold timer over the whole screen (docs/screens.md). It only measures: nothing is logged and
 * nothing is kept, so a reload drops it.
 */
export function HoldTimer({
  startedAt,
  target,
  onStop,
}: {
  startedAt: number
  /** In whole seconds. */
  target: number
  /** With the whole seconds held, or `undefined` when it was cancelled before the hold began. */
  onStop: (held: number | undefined) => void
}) {
  const view = holdAt(startedAt, target, useNow(startedAt))
  const reached = view.phase === 'target'
  const begun = view.phase !== 'lead'
  useWakeLock(true)
  useTimerSignalAt('go', startedAt + leadIn * 1000)
  useTimerSignalAt('finished', startedAt + (leadIn + target) * 1000)
  // A "go" of the rest would sound like the start of the hold.
  useEffect(() => holdBackRestSignals(), [])
  // Not before: cancelling while taking position leaves the rest as it was.
  useEffect(() => {
    if (begun) stopRestTimer()
  }, [begun])

  const stop = () => {
    // Read now: the screen can be a moment behind.
    const at = holdAt(startedAt, target, Date.now())
    if (at.phase === 'lead') return onStop(undefined)
    stopRestTimer()
    onStop(Math.max(1, at.seconds))
  }

  return (
    <TapScreen
      label="Hold timer"
      action={begun ? 'Stop hold timer' : 'Cancel hold timer'}
      onTap={stop}
      className={clsx(
        reached ? 'bg-routine text-on-routine motion-safe:animate-flash' : 'bg-surface text-text',
      )}
    >
      {reached && (
        <Check
          aria-hidden
          className="size-[min(55vw,35dvh,15rem)] motion-full:animate-pop"
          strokeWidth={3}
        />
      )}
      <p className="text-2xl font-bold">
        {view.phase === 'lead' ? 'Get ready' : reached ? 'Target reached' : 'Hold'}
      </p>
      <p
        className={clsx(
          'leading-none font-extrabold tabular-nums',
          reached
            ? 'text-6xl'
            : // From 1024 px readable from across the room.
              'text-[length:min(50vw,40dvh,13rem)] lg:text-[length:min(40vw,55dvh)]',
        )}
      >
        {reached ? `${view.seconds} s` : view.seconds}
      </p>
      {view.phase === 'holding' && <p className="text-xl">of {target} seconds</p>}
      <p className={clsx('text-lg', !reached && 'text-muted')}>
        Tap anywhere to {begun ? 'stop' : 'cancel'}
      </p>
      {/* There from the start, so that a screen reader hears it change. It says the target only. */}
      <p role="status" className="sr-only">
        {reached && 'Target reached'}
      </p>
    </TapScreen>
  )
}
