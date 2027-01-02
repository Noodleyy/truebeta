import { clsx } from 'clsx'
import { Check, SkipForward, Timer, X } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import { stopRestTimer, useRestClock, type RestTimer } from '../../data/restTimer.ts'
import { clock } from '../../ui/clock.ts'
import { Button } from '../../ui/Button.tsx'
import { transitionWithin } from '../../ui/motion.ts'
import { useLargeRestTimer } from '../../ui/useDesktop.ts'

type RestView = NonNullable<ReturnType<typeof useRestClock>>

/**
 * The Rest timer of the logging screen (docs/screens.md): large, in the middle, with its button
 * below it, from 1024 px wide in a window more than 800 px high. Otherwise one row.
 */
export function RestTimerRing({
  timer,
  onClose,
}: {
  timer: RestTimer | undefined
  /** After skipping or closing it: its button is gone then. */
  onClose: () => void
}) {
  const view = useRestClock(timer)
  const large = useLargeRestTimer()
  if (!timer || !view) return null
  const done = view.phase === 'done'
  const button = (className: string) => (
    <Button
      name={done ? 'Close rest timer' : 'Skip rest'}
      Icon={done ? X : SkipForward}
      shape="wide"
      className={className}
      onClick={() =>
        void transitionWithin('rest-end', () => {
          stopRestTimer()
          onClose()
        })
      }
    >
      {done ? 'Close' : 'Skip rest'}
    </Button>
  )
  if (large) {
    return (
      <div data-log="ring" className="flex flex-col items-center gap-2">
        <LargeRing timer={timer} view={view} />
        {button('px-4')}
      </div>
    )
  }
  return (
    // It takes the height that is left, before anything else does, and gives it up first.
    <div data-log="ring" className="[container-type:size] max-h-48 min-h-28 flex-[1000_1_7rem]">
      <div className="grid h-full grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-x-3">
        <RingAndWords timer={timer} view={view} />
        {button(
          'col-start-3 row-start-1 w-full max-w-24 flex-col justify-self-start px-1 py-2 whitespace-nowrap',
        )}
      </div>
    </div>
  )
}

/** The ring with only the time, and the words on its left. */
function RingAndWords({ timer, view }: { timer: RestTimer; view: RestView }) {
  const { min, max } = timer.rest
  const range = min !== max
  const done = view.phase === 'done'
  const time = clock(view.left)
  return (
    <div
      role="timer"
      aria-label="Rest timer"
      className="col-span-2 col-start-1 row-start-1 grid grid-cols-subgrid items-center"
    >
      {/* First, so that it is read before the words, though they stand left of it. */}
      <Ring
        timer={timer}
        view={view}
        className="col-start-2 row-start-1 size-[min(100cqh,46cqw)]"
        faceClass="size-[calc(100%-1.5rem)]"
      >
        {done ? (
          <Check aria-hidden className="size-1/2" />
        ) : (
          <p
            className={clsx(
              'leading-none font-extrabold tabular-nums',
              // From ten minutes on, the time has one digit more.
              time.length > 4 ? 'text-[length:32cqw]' : 'text-[length:40cqw]',
            )}
          >
            {time}
          </p>
        )}
      </Ring>
      <div className="col-start-1 row-start-1 flex flex-col items-end text-right text-sm">
        {done && <p className="text-base font-extrabold">Rest done</p>}
        {view.phase === 'ready' && <p>You can go</p>}
        {range ? (
          <>
            <p className={clsx(view.phase === 'resting' && 'font-extrabold')}>min {clock(min)}</p>
            <p className={clsx(view.phase !== 'resting' && 'font-extrabold')}>max {clock(max)}</p>
          </>
        ) : (
          <p className="font-extrabold">rest {clock(max)}</p>
        )}
      </div>
    </div>
  )
}

/** The ring with its words inside. */
function LargeRing({ timer, view }: { timer: RestTimer; view: RestView }) {
  const { min, max } = timer.rest
  const range = min !== max
  const done = view.phase === 'done'
  const Icon = view.phase === 'resting' ? Timer : Check
  return (
    <Ring
      role="timer"
      aria-label="Rest timer"
      timer={timer}
      view={view}
      className="aspect-square w-[min(75vw,18rem,32dvh)] min-w-48"
      faceClass="aspect-square w-[calc(100%-2.5rem)] p-2 text-center"
    >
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
    </Ring>
  )
}

/** The outline that fills as the rest passes, with a line at the minimum of a range. */
function Ring({
  timer,
  view,
  className,
  faceClass,
  children,
  ...props
}: {
  timer: RestTimer
  view: RestView
  className: string
  /** The size of the face inside the ring. */
  faceClass: string
  children: ReactNode
  role?: 'timer'
  'aria-label'?: string
}) {
  const { min, max } = timer.rest
  return (
    <div
      {...props}
      className={clsx('grid place-items-center rounded-hold rest-ring', className)}
      style={
        {
          '--passed': `${view.passed * 100}%`,
          '--minimum': `${(min / max) * 100}%`,
          '--mark': min !== max ? 'var(--color-text)' : 'transparent',
        } as CSSProperties
      }
    >
      <div
        className={clsx(
          '@container flex flex-col items-center justify-center rounded-hold rest-face',
          faceClass,
        )}
      >
        {children}
      </div>
    </div>
  )
}
