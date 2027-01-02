import { clsx } from 'clsx'
import { Flag, Info } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { usePalette } from '../data/appearance.ts'
import type { Stretch } from '../data/stretches.ts'
import { IconButton } from '../ui/Button.tsx'
import { reducesMotion } from '../ui/motion.ts'
import { Sheet } from '../ui/Sheet.tsx'
import { canDraw } from './figure/canDraw.ts'
import { figures } from './figure/poses.ts'
import { StretchFigure, type Shown } from './figure/StretchFigure.tsx'

/** The i icon of a stretch, and the sheet that explains it. */
export function HowToDo({ stretch }: { stretch: Stretch }) {
  const [open, setOpen] = useState(false)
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
      {open && (
        <Sheet title={stretch.name} onClose={() => setOpen(false)}>
          <Explanation stretch={stretch} />
        </Sheet>
      )}
    </div>
  )
}

function Explanation({ stretch }: { stretch: Stretch }) {
  const [able, setAble] = useState(canDraw)
  const figure = able ? figures[stretch.id] : undefined
  // It starts moving at once, except with reduced motion.
  const [plays, setPlays] = useState(() => !reducesMotion())
  const [shown, setShown] = useState<Shown>(0)
  const colours = colourNames[usePalette()]
  const show = (next: Shown) => {
    setPlays(false)
    setShown(next)
  }
  const moment = (at: Shown, children: ReactNode) => (
    <button
      type="button"
      data-press-row
      aria-pressed={!plays && shown === at}
      onClick={() => show(at)}
      className={clsx(
        // Room for the figure above it, which stays in view, when the focus scrolls to it.
        'flex min-h-11 w-full scroll-mt-80 items-start gap-2 rounded-hold-wide border-l-4 px-3 py-2 text-left',
        shown === at ? 'border-trio-1-line bg-fill' : 'border-transparent',
      )}
    >
      {children}
    </button>
  )

  return (
    <>
      <p>{stretch.sentence}</p>
      {figure && (
        // Stays in view while the steps scroll, in a window that is high enough for both.
        <div className="bg-card py-1 [@media(min-height:40rem)]:sticky [@media(min-height:40rem)]:-top-4 [@media(min-height:40rem)]:z-10 lg:[@media(min-height:40rem)]:-top-6">
          <StretchFigure
            figure={figure}
            plays={plays}
            shown={shown}
            onPlays={setPlays}
            onStep={setShown}
            onUnable={() => setAble(false)}
          />
        </div>
      )}
      <div className="flex flex-col gap-1">
        <Labelled label="Stretches" colour={figure && ['bg-trio-1-line', colours.stretches]}>
          {stretch.stretched}
        </Labelled>
        <Labelled label="Works" colour={figure && ['bg-trio-3-line', colours.works]}>
          {stretch.working}
        </Labelled>
        <Labelled label="You need">{stretch.need}</Labelled>
      </div>
      <ol className={clsx('flex flex-col', figure ? 'gap-1' : 'list-decimal gap-2 pl-6')}>
        {stretch.steps.map((step, at) => (
          <li key={step}>
            {figure
              ? moment(
                  at,
                  <>
                    <span className="sr-only">Show step </span>
                    <b>{at + 1}.</b>
                    <span>{step}</span>
                  </>,
                )
              : step}
          </li>
        ))}
      </ol>
      {figure?.goal && (
        <div className="flex">
          {moment(
            'goal',
            <>
              <Flag aria-hidden className="mt-0.5 size-5 shrink-0" />
              <b>{figure.goal.title}</b>
            </>,
          )}
        </div>
      )}
      <Labelled label="Good to know">{stretch.goodToKnow}</Labelled>
      <p>{stretch.whenReady}</p>
    </>
  )
}

/** What the two colours of the figure are called (docs/colours.md). */
const colourNames = {
  sunset: { stretches: 'coral', works: 'purple' },
  pastel: { stretches: 'peach', works: 'lavender' },
}

const Labelled = ({
  label,
  colour,
  children,
}: {
  label: string
  /** The class of a swatch and the name of the colour, when the figure shows it. */
  colour?: [swatch: string, name: string] | undefined
  children: string
}) => (
  <p>
    {colour && (
      <span aria-hidden className={clsx('mr-2 inline-block size-3 rounded-hold', colour[0])} />
    )}
    <b>
      {label}
      {colour && ` (${colour[1]})`}:
    </b>{' '}
    {children}
  </p>
)
