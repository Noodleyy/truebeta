// PROTOTYPE for ticket 206, throwaway. The pieces of the flowchart: a question with its answers, the
// stretch that it leads to, and the lines between them.
import { clsx } from 'clsx'
import { Check, Pencil, Plus } from 'lucide-react'
import { lazy, Suspense, useId, useState } from 'react'
import { useMode, usePalette } from '../data/appearance.ts'
import { ExplainButton } from '../prototype208/Explain.tsx'
import { stretchWith } from '../prototype208/stretches.ts'
import { IconButton } from '../ui/Button.tsx'
import { Card } from '../ui/Card.tsx'
import { Tag } from '../ui/Tag.tsx'
import { ChoosePart } from './ChoosePart.tsx'
import {
  already,
  answer,
  measurement,
  optionWith,
  partName,
  useMaking,
  type PartId,
} from './plan.ts'
import type { Question } from './questions.ts'

const StillFigure = lazy(() =>
  import('../prototype208/StageD.tsx').then((all) => ({ default: all.StillFigure })),
)

/** The lines between a question and its answers, or between the answers and where they lead. */
function Lines({ count, chosen, down }: { count: number; chosen: number; down: boolean }) {
  const x = (at: number) => ((at + 0.5) / count) * 100
  const path = (at: number) => (down ? `M50 0V14H${x(at)}V28` : `M${x(at)} 0V14H50V28`)
  return (
    <svg
      aria-hidden
      viewBox="0 0 100 28"
      preserveAspectRatio="none"
      className="h-7 w-full overflow-visible fill-none"
    >
      {Array.from({ length: count }, (_, at) => at)
        .filter((at) => down || chosen < 0 || at === chosen)
        .map((at) => (
          <path
            key={at}
            d={path(at)}
            vectorEffect="non-scaling-stroke"
            strokeWidth="2"
            className="stroke-edge"
            strokeDasharray={!down && chosen < 0 ? '4 5' : undefined}
          />
        ))}
      {chosen >= 0 && (
        <path
          d={path(chosen)}
          vectorEffect="non-scaling-stroke"
          strokeWidth="5"
          strokeLinejoin="round"
          className="stroke-accent"
        />
      )}
    </svg>
  )
}
export const Line = ({ on }: { on: boolean }) => (
  <div
    aria-hidden
    className={clsx(
      'mx-auto h-7',
      on ? 'w-[5px] bg-accent' : 'w-0 border-l-2 border-dashed border-edge',
    )}
  />
)

export function Ask({ question, leads = true }: { question: Question; leads?: boolean }) {
  const { answers } = useMaking()
  const name = useId()
  const look = `${usePalette()} ${useMode()}`
  const columns = question.answers.length
  const chosen = question.answers.findIndex(({ id }) => id === answers[question.id])
  return (
    <fieldset className="min-w-0">
      <legend className="float-left w-full">
        <Card className="px-4 py-3 text-center font-bold">
          {question.ask}
          {question.id === 'pancake' && measurement && chosen >= 0 && (
            <span className="block text-sm font-normal text-muted">{measurement}</span>
          )}
        </Card>
      </legend>
      <div className="clear-both">
        <Lines count={columns} chosen={chosen} down />
        <div className={clsx('grid', columns === 2 ? 'grid-cols-2' : 'grid-cols-4')}>
          {question.answers.map((each, at) => (
            <div key={each.id} className={clsx('flex', columns === 2 ? 'px-4' : 'px-0.5 lg:px-2')}>
              <label
                className={clsx(
                  'flex w-full cursor-pointer flex-col items-center overflow-hidden rounded-hold-wide border-2 pb-2 text-center has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent',
                  at === chosen ? 'border-accent bg-fill' : 'border-edge bg-card',
                )}
              >
                <input
                  type="radio"
                  name={name}
                  checked={at === chosen}
                  onChange={() => answer(question, each.id)}
                  className="sr-only"
                />
                <Suspense fallback={<div className="aspect-[4/3] w-full" />}>
                  <StillFigure
                    stretch={stretchWith(question.figure)}
                    pose={each.pose}
                    look={look}
                    className="aspect-[4/3] w-full"
                  />
                </Suspense>
                <span
                  className={clsx(
                    'flex flex-1 items-center gap-1 px-1 leading-tight',
                    columns === 2 ? 'font-bold' : 'text-xs font-bold lg:text-sm',
                  )}
                >
                  {at === chosen && columns === 2 && <Check aria-hidden className="size-5" />}
                  {each.word}
                </span>
              </label>
            </div>
          ))}
        </div>
        {leads && <Lines count={columns} chosen={chosen} down={false} />}
      </div>
    </fieldset>
  )
}

/** The stretch of a part, where it came from, and the button to take another. */
export function Outcome({ part }: { part: PartId }) {
  const { plan, suggested, saved } = useMaking()
  const [open, setOpen] = useState(false)
  const slot = plan[part]
  const name = partName(part)
  const sheet = open && <ChoosePart part={part} onClose={() => setOpen(false)} />
  if (!slot || slot.id === 'none')
    return (
      <div className="flex items-center gap-2 rounded-hold-wide border-2 border-dashed border-edge py-2 pr-2 pl-4">
        <p className="min-w-0 flex-1 text-muted">
          <b>{name}</b>
          {slot && ' · left out'}
        </p>
        <IconButton
          name={slot ? `Add ${name}` : `Pick ${name} yourself`}
          Icon={slot ? Plus : Pencil}
          variant="quiet"
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
        />
        {sheet}
      </div>
    )
  const option = optionWith(slot.id)
  const before = saved?.[part]
  const advised = suggested[part]
  return (
    <div className="flex items-start gap-1 rounded-hold-wide border-2 border-accent bg-card py-3 pr-2 pl-4 motion-full:animate-pop">
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
          {name}
          {(already[slot.id] || !option.part) && <Tag filled>Yours</Tag>}
        </p>
        <p className="font-bold">
          {option.name}
          {slot.step && <span className="font-normal"> · {slot.step}</span>}
        </p>
        <p className="text-sm">
          {advised?.id === slot.id
            ? advised.why
            : before?.id === slot.id
              ? 'In your plan now.'
              : 'Your own pick.'}
        </p>
        {before && before.id !== slot.id && before.id !== 'none' && (
          <p className="text-sm text-muted">In your plan now: {optionWith(before.id).name}</p>
        )}
      </div>
      <ExplainButton name={option.name.replace('’', "'")} />
      <IconButton
        name={`Another stretch for ${name}`}
        Icon={Pencil}
        variant="quiet"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      />
      {sheet}
    </div>
  )
}
