// PROTOTYPE for issue 54, throwaway. Three ways to make the Rest timer small, chosen by
// `data-variant` on <html> (prototypeRest.css). The words are there twice: CSS shows one of them.
import { clsx } from 'clsx'
import { Check, SkipForward, Timer, X } from 'lucide-react'
import type { CSSProperties } from 'react'
import { stopRestTimer, useRestClock, type RestTimer } from '../../data/restTimer.ts'
import { clock } from '../../ui/clock.ts'
import { Button } from '../../ui/Button.tsx'
import { transitionWithin } from '../../ui/motion.ts'
import './prototypeRest.css'

export function RestTimerRing({
  timer,
  onClose,
}: {
  timer: RestTimer | undefined
  onClose: () => void
}) {
  const view = useRestClock(timer)
  if (!timer || !view) return null
  const done = view.phase === 'done'
  const { min, max } = timer.rest
  const range = min !== max
  const Icon = view.phase === 'resting' ? Timer : Check
  const time = done ? 'Rest done' : clock(view.left)
  const ends = range ? (
    <>
      <span className={clsx(view.phase === 'resting' && 'font-extrabold')}>min {clock(min)}</span>
      <span className={clsx(view.phase !== 'resting' && 'font-extrabold')}>max {clock(max)}</span>
    </>
  ) : (
    <span>rest {clock(max)}</span>
  )
  return (
    <div data-log="ring" className="proto-slot">
      <div className="proto-rest" data-phase={view.phase}>
        <div
          role="timer"
          aria-label="Rest timer"
          className="proto-ring rounded-hold rest-ring"
          style={
            {
              '--passed': `${view.passed * 100}%`,
              '--minimum': `${(min / max) * 100}%`,
              '--mark': range ? 'var(--color-text)' : 'transparent',
            } as CSSProperties
          }
        >
          <div className="proto-face rounded-hold rest-face">
            <Icon aria-hidden className="proto-icon" />
            <p className="proto-time-in">{time}</p>
            {view.phase === 'ready' && <p className="proto-go-in">You can go</p>}
            <p className="proto-ends-in">{ends}</p>
          </div>
        </div>
        <div className="proto-words">
          <p className="proto-time-out">{time}</p>
          {view.phase === 'ready' && <p className="proto-go-out">You can go</p>}
          <p className="proto-done-out">{done && 'Rest done'}</p>
          <p className="proto-ends-out">{ends}</p>
        </div>
        <Button
          name={done ? 'Close rest timer' : 'Skip rest'}
          Icon={done ? X : SkipForward}
          shape="wide"
          className="proto-skip px-4"
          onClick={() => void transitionWithin('rest-end', stopRestTimer).then(onClose)}
        >
          <span>{done ? 'Close' : 'Skip rest'}</span>
        </Button>
      </div>
    </div>
  )
}
