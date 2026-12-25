import { clsx } from 'clsx'
import { Check, SkipForward, Timer, X } from 'lucide-react'
import type { CSSProperties } from 'react'
import { stopRestTimer, useRestClock, type RestTimer } from '../../data/restTimer.ts'
import { Button } from '../../ui/Button.tsx'

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

/** The Rest timer, large in the middle of the logging screen (docs/screens.md). */
export function RestTimerRing({
  timer,
  onClose,
}: {
  timer: RestTimer | undefined
  /** After skipping or closing it: its button is gone then. */
  onClose: () => void
}) {
  const view = useRestClock(timer)
  const done = view?.phase === 'done'
  return (
    <>
      {timer && view && (
        <div className="flex flex-col items-center gap-2">
          <Ring timer={timer} view={view} />
          <Button
            name={done ? 'Close rest timer' : 'Skip rest'}
            Icon={done ? X : SkipForward}
            shape="wide"
            className="px-4"
            onClick={() => {
              stopRestTimer()
              onClose()
            }}
          >
            {done ? 'Close' : 'Skip rest'}
          </Button>
        </div>
      )}
    </>
  )
}

function Ring({
  timer,
  view,
}: {
  timer: RestTimer
  view: NonNullable<ReturnType<typeof useRestClock>>
}) {
  const { min, max } = timer.rest
  const range = min !== max
  const done = view.phase === 'done'
  const Icon = view.phase === 'resting' ? Timer : Check
  return (
    <div
      role="timer"
      aria-label="Rest timer"
      className="grid aspect-square w-[min(75vw,18rem,32dvh)] min-w-48 place-items-center rounded-hold rest-ring"
      style={
        {
          '--passed': `${view.passed * 100}%`,
          '--minimum': `${(min / max) * 100}%`,
          '--mark': range ? 'var(--color-text)' : 'transparent',
        } as CSSProperties
      }
    >
      <div className="@container flex aspect-square w-[calc(100%-2.5rem)] flex-col items-center justify-center rounded-hold rest-face p-2 text-center">
        <Icon aria-hidden className="size-6" />
        <p
          className={clsx(
            'leading-none font-extrabold tabular-nums',
            done ? 'text-[length:min(16cqw,1.875rem)]' : 'text-[length:min(30cqw,4.5rem)]',
          )}
        >
          {done ? 'Rest done' : clock(view.left)}
        </p>
        {view.phase === 'ready' && <p>You can go</p>}
        {range ? (
          <p className="flex flex-wrap justify-center gap-x-3 text-sm">
            <span className={clsx(view.phase === 'resting' && 'font-extrabold')}>
              min {clock(min)}
            </span>
            <span className={clsx(view.phase !== 'resting' && 'font-extrabold')}>
              max {clock(max)}
            </span>
          </p>
        ) : (
          <p>rest {clock(max)}</p>
        )}
      </div>
    </div>
  )
}
