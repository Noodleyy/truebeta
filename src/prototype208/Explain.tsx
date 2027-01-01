// PROTOTYPE for ticket 208, throwaway. The button, and what it opens.
import { clsx } from 'clsx'
import { Flag, Info, Pause, Play, RotateCw } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { useMode, usePalette } from '../data/appearance.ts'
import { IconButton } from '../ui/Button.tsx'
import { Sheet } from '../ui/Sheet.tsx'
import { startOf } from './figure.ts'
import { useOptions } from './options.ts'
import type { Wish } from './StageD.tsx'
import { stretchNamed, zoneNames, type Kind, type Stretch, type Zone } from './stretches.ts'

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
  return (
    <Sheet title={stretch.name} onClose={onClose}>
      <p className="-mt-2">{stretch.sentence}</p>
      <Steps stretch={stretch} />
      <p>
        <b>Good to know:</b> {stretch.goodToKnow}
      </p>
    </Sheet>
  )
}

/** D: one figure that moves on to the step that is tapped. */
function Steps({ stretch }: { stretch: Stretch }) {
  'use no memo'
  const { motion, figure, dumbbells } = useOptions()
  const look = `${usePalette()} ${useMode()} ${dumbbells}`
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
              style={figure}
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
      <Legend stretch={stretch} />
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

const list = new Intl.ListFormat('en')
/** What the two colours of the figure mean, in words. */
export function Legend({ stretch }: { stretch: Stretch }) {
  const zones = Object.entries(stretch.zones) as [Zone, Kind][]
  return (
    <ul className="flex flex-col gap-1">
      {(['stretches', 'works'] as const).map((kind) => {
        const names = zones.filter(([, each]) => each === kind).map(([zone]) => zoneNames[zone])
        return (
          names.length > 0 && (
            <li key={kind} className="flex items-start gap-2">
              <span
                aria-hidden
                className={clsx(
                  'mt-1 size-4 shrink-0 rounded-hold',
                  kind === 'works' ? 'bg-trio-3-line' : 'bg-trio-1-line',
                )}
              />
              <span>
                <b>{kind === 'works' ? 'Works:' : 'Stretches:'}</b> {list.format(names)}
              </span>
            </li>
          )
        )
      })}
    </ul>
  )
}

const Need = ({ stretch }: { stretch: Stretch }) => (
  <p>
    <b>You need:</b> {stretch.need}
  </p>
)

const lessMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches
