// PROTOTYPE for ticket 208, throwaway. The button, and what it opens.
import { clsx } from 'clsx'
import { Info, Pause, Play, RotateCw } from 'lucide-react'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { useMode, usePalette } from '../data/appearance.ts'
import { Button, IconButton } from '../ui/Button.tsx'
import { Sheet } from '../ui/Sheet.tsx'
import { poseAt } from './figure.ts'
import { useOptions, type Variant } from './options.ts'
import { stretchNamed, type Stretch } from './stretches.ts'
import { SvgFigure } from './SvgFigure.tsx'

const ThreeFigure = lazy(() => import('./ThreeFigure.tsx'))

export function ExplainButton({ name }: { name: string }) {
  const { button } = useOptions()
  const [open, setOpen] = useState(false)
  const stretch = stretchNamed(name)
  if (!stretch) return null
  const label = `How to do ${stretch.name}`
  const props = { name: label, onClick: () => setOpen(true), 'aria-haspopup': 'dialog' as const }
  return (
    // A box of its own, so that the hold shape of its neighbours stays.
    <div className="flex shrink-0">
      {button === 'icon' && <IconButton {...props} Icon={Info} variant="quiet" />}
      {button === 'words' && (
        <Button
          {...props}
          name="How to"
          aria-label={`How to: ${stretch.name}`}
          Icon={Info}
          className="px-3"
        >
          How to
        </Button>
      )}
      {button === 'picture' && (
        <button
          type="button"
          aria-label={label}
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
          className="relative min-h-14 min-w-20 rounded-hold-wide bg-fill"
        >
          <SvgFigure
            scene={stretch.scene(stretch.stills[2]!)}
            stretch={stretch}
            turn={stretch.view.turn}
            className="h-14 w-20"
          />
          <Info aria-hidden className="absolute -top-1 -right-1 size-5 rounded-full bg-card" />
        </button>
      )}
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
      ) : (
        <Moving key={variant} stretch={stretch} variant={variant} />
      )}
      <p>
        <b>Good to know:</b> {stretch.goodToKnow}
      </p>
    </Sheet>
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
              arrow={stretch.arrows[at]}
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
