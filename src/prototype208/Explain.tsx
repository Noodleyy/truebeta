// PROTOTYPE for ticket 208, throwaway. The button, and what it opens.
import { clsx } from 'clsx'
import { Flag, Info, Pause, Play, RotateCw } from 'lucide-react'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { useMode, usePalette } from '../data/appearance.ts'
import { IconButton } from '../ui/Button.tsx'
import { Sheet } from '../ui/Sheet.tsx'
import { poseAt, startOf } from './figure.ts'
import { useOptions, type Variant } from './options.ts'
import type { Wish } from './StageD.tsx'
import { stretchNamed, type Stretch } from './stretches.ts'
import { SvgFigure } from './SvgFigure.tsx'

const ThreeFigure = lazy(() => import('./ThreeFigure.tsx'))
const LiveFigure = lazy(() => import('./StageD.tsx').then((all) => ({ default: all.LiveFigure })))

export function ExplainButton({ name }: { name: string }) {
  const [open, setOpen] = useState(false)
  const stretch = stretchNamed(name)
  if (!stretch) return null
  return (
    // A box of its own, so that the hold shape of its neighbours stays.
    <div className="flex shrink-0">
      <IconButton
        name={`How to do ${stretch.name}`}
        Icon={Info}
        variant="quiet"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      />
      {open && <ExplainSheet stretch={stretch} onClose={() => setOpen(false)} />}
    </div>
  )
}

function ExplainSheet({ stretch, onClose }: { stretch: Stretch; onClose: () => void }) {
  const { variant } = useOptions()
  return (
    <Sheet title={stretch.name} onClose={onClose}>
      <p className="-mt-2">{stretch.sentence}</p>
      {variant === 'C' ? (
        <Pictures stretch={stretch} />
      ) : variant === 'D' ? (
        <Steps stretch={stretch} />
      ) : (
        <Moving key={variant} stretch={stretch} variant={variant} />
      )}
      <p>
        <b>Good to know:</b> {stretch.goodToKnow}
      </p>
    </Sheet>
  )
}

/** D: one figure that moves on to the step that is tapped. */
function Steps({ stretch }: { stretch: Stretch }) {
  'use no memo'
  const { motion } = useOptions()
  const look = `${usePalette()} ${useMode()}`
  const plays = motion === 'plays' && !lessMotion()
  const [wish, setWish] = useState<Wish>(() =>
    plays ? { plays: true, from: 0 } : { plays: false, pose: stretch.stills[0]! },
  )
  const [shown, setShown] = useState<number | 'goal'>(0)
  const [turns, setTurns] = useState(0)
  const show = (step: number | 'goal') => {
    setShown(step)
    setWish({ plays: false, pose: step === 'goal' ? stretch.goal!.pose : stretch.stills[step]! })
  }
  const row = (active: boolean) =>
    clsx(
      'flex w-full gap-2 rounded-hold-wide border-l-4 px-3 py-2 text-left',
      active ? 'border-trio-1-line bg-fill' : 'border-transparent',
    )
  return (
    <>
      {/* Stays in view while the steps scroll. */}
      <div className="sticky -top-4 z-10 bg-card py-1 lg:-top-6">
        <p className="sr-only">{stretch.picture}</p>
        <div className="relative cursor-grab touch-pan-y overflow-hidden rounded-hold-wide bg-surface active:cursor-grabbing">
          <Suspense fallback={<div className="aspect-[320/220] w-full" />}>
            <LiveFigure
              stretch={stretch}
              wish={wish}
              turns={turns}
              look={look}
              onStep={setShown}
              className="block aspect-[320/220] w-full touch-pan-y"
            />
          </Suspense>
          <div className="absolute right-1 bottom-1 flex">
            <IconButton
              name={wish.plays ? 'Pause' : 'Play'}
              Icon={wish.plays ? Pause : Play}
              variant="quiet"
              onClick={() => {
                if (wish.plays) show(shown)
                else
                  setWish({
                    plays: true,
                    from: typeof shown === 'number' ? startOf(stretch.moments, shown) : 0,
                  })
              }}
            />
          </div>
          <div className="absolute bottom-1 left-1 flex">
            <IconButton
              name="Turn the figure"
              Icon={RotateCw}
              variant="quiet"
              onClick={() => setTurns(turns + 1)}
            />
          </div>
        </div>
      </div>
      <Need stretch={stretch} />
      <ol className="flex flex-col gap-1">
        {stretch.steps.map((step, at) => (
          <li key={step}>
            <button
              type="button"
              data-press-row
              aria-pressed={!wish.plays && shown === at}
              aria-label={`Show step ${at + 1}: ${step}`}
              onClick={() => show(at)}
              className={row(shown === at)}
            >
              <b>{at + 1}.</b>
              <span>{step}</span>
            </button>
          </li>
        ))}
      </ol>
      {stretch.goal && (
        <div className="flex">
          <button
            type="button"
            data-press-row
            aria-pressed={shown === 'goal'}
            onClick={() => show('goal')}
            className={row(shown === 'goal')}
          >
            <Flag aria-hidden className="mt-0.5 size-5 shrink-0" />
            <span>
              <b>{stretch.goal.title}.</b> {stretch.goal.text}
            </span>
          </button>
        </div>
      )}
    </>
  )
}

const Need = ({ stretch }: { stretch: Stretch }) => (
  <p>
    <b>You need:</b> {stretch.need}
  </p>
)

/** C: a still, flat picture beside every step. */
function Pictures({ stretch }: { stretch: Stretch }) {
  return (
    <>
      <Need stretch={stretch} />
      <ol className="flex flex-col gap-3">
        {stretch.steps.map((step, at) => (
          <li key={step} className="flex items-center gap-3">
            <SvgFigure
              flat
              arrow={stretch.arrows?.[at]}
              scene={stretch.scene(stretch.stills[at]!)}
              stretch={stretch}
              turn={stretch.view.turn}
              className="w-36 shrink-0 rounded-hold-wide bg-surface"
            />
            <p className="min-w-0 flex-1">
              <b>{at + 1}.</b> {step}
            </p>
          </li>
        ))}
      </ol>
    </>
  )
}

const lessMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** A and B: one figure that moves and can be turned, with the steps below it. */
function Moving({ stretch, variant }: { stretch: Stretch; variant: Variant }) {
  'use no memo'
  const { motion } = useOptions()
  const look = `${usePalette()} ${useMode()}`
  const [playing, setPlaying] = useState(() => motion === 'plays' && !lessMotion())
  const [seconds, setSeconds] = useState(0)
  /** A step that was tapped: the figure stands still in it. */
  const [still, setStill] = useState<number | undefined>(playing ? undefined : 2)
  const [turn, setTurn] = useState(stretch.view.turn)
  const drag = useRef<{ x: number; turn: number }>(undefined)
  useEffect(() => {
    if (!playing) return
    let frame = 0
    let last = performance.now()
    const tick = (now: number) => {
      setSeconds((before) => before + Math.min(0.1, (now - last) / 1000))
      last = now
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing])
  const moment =
    still === undefined
      ? poseAt(stretch.moments, seconds)
      : { pose: stretch.stills[still]!, step: still }
  const scene = stretch.scene(moment.pose)
  const figure = { scene, stretch, turn, className: 'w-full h-auto aspect-[320/220] block' }
  return (
    <>
      <div className="relative">
        <p className="sr-only">{stretch.picture}</p>
        <div
          className="cursor-grab touch-pan-y rounded-hold-wide bg-surface active:cursor-grabbing"
          onPointerDown={(event) => {
            drag.current = { x: event.clientX, turn }
            event.currentTarget.setPointerCapture(event.pointerId)
          }}
          onPointerMove={(event) => {
            if (drag.current) setTurn(drag.current.turn - (event.clientX - drag.current.x) * 0.6)
          }}
          onPointerUp={() => (drag.current = undefined)}
          onPointerCancel={() => (drag.current = undefined)}
        >
          {variant === 'A' ? (
            <Suspense fallback={<div className={figure.className} />}>
              <ThreeFigure {...figure} look={look} />
            </Suspense>
          ) : (
            <SvgFigure {...figure} />
          )}
        </div>
        <div className="absolute right-1 bottom-1 flex">
          <IconButton
            name={playing ? 'Pause' : 'Play'}
            Icon={playing ? Pause : Play}
            variant="quiet"
            onClick={() => {
              setStill(playing ? moment.step : undefined)
              setPlaying(!playing)
            }}
          />
        </div>
        <div className="absolute bottom-1 left-1 flex">
          <IconButton
            name="Turn the figure"
            Icon={RotateCw}
            variant="quiet"
            onClick={() => setTurn((before) => before + 45)}
          />
        </div>
      </div>
      <Need stretch={stretch} />
      <ol className="flex flex-col gap-1">
        {stretch.steps.map((step, at) => (
          <li key={step}>
            <button
              type="button"
              data-press-row
              aria-pressed={still === at}
              aria-label={`Show step ${at + 1}: ${step}`}
              onClick={() => {
                setPlaying(false)
                setStill(at)
              }}
              className={clsx(
                'flex w-full gap-2 rounded-hold-wide border-l-4 px-3 py-2 text-left',
                moment.step === at ? 'border-trio-1-line bg-fill' : 'border-transparent',
              )}
            >
              <b>{at + 1}.</b>
              <span>{step}</span>
            </button>
          </li>
        ))}
      </ol>
    </>
  )
}
