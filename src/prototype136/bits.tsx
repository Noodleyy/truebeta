/* eslint-disable */
// PROTOTYPE for ticket 136, throwaway. Pieces that several variants use.
import { clsx } from 'clsx'
import { Check, ExternalLink, Feather, Minus, Plus, Route as RouteIcon } from 'lucide-react'
import { createContext, useId, useState, type ReactNode } from 'react'
import type { Exercise } from '../data/exercises.ts'
import type { Prescription, Range } from '../data/routines.ts'
import { describeDose } from '../domain-ui/dose.ts'
import { Button, IconButton } from '../ui/Button.tsx'
import { Card } from '../ui/Card.tsx'
import { Disclosure } from '../ui/Disclosure.tsx'
import { ListRow } from '../ui/ListRow.tsx'
import { Sheet } from '../ui/Sheet.tsx'
import { categories, type BuiltIn, type Category } from './plans.ts'
import { chooseWeek, optionsFor, usePlanOf, type Choice, type Plan, type View } from './state.ts'

export function PlanBadge() {
  return (
    <span
      aria-hidden
      className="flex size-12 shrink-0 items-center justify-center rounded-hold bg-fill"
    >
      <RouteIcon className="size-6" />
    </span>
  )
}

/** The name of the Plan beside a short Routine name such as "Skill 1". */
export function PlanName({ routineId }: { routineId: string | null | undefined }) {
  const plan = usePlanOf(routineId)
  if (!plan) return null
  return <span className="text-sm font-normal text-muted">{plan.name}</span>
}

export const weekName = (week: number, weeks: number) =>
  week === weeks ? `Week ${week} of ${weeks} · Deload` : `Week ${week} of ${weeks}`

const deloadLine = 'Deload week: 1 set of everything, and go lighter too.'
export function DeloadLine({ children = deloadLine }: { children?: ReactNode }) {
  return (
    <p className="flex items-center gap-2 text-muted">
      <Feather aria-hidden className="size-5 shrink-0" />
      {children}
    </p>
  )
}

/** Thin bars, one per week. The name beside it says it in words. */
export function WeekBars({ week, weeks }: { week: number; weeks: number }) {
  return (
    <div aria-hidden className="flex gap-1">
      {Array.from({ length: weeks }, (_, i) => (
        <span
          key={i}
          className={clsx(
            'h-2 flex-1 rounded-full border',
            i + 1 < week && 'border-accent bg-accent opacity-50',
            i + 1 === week && 'border-accent bg-accent',
            i + 1 > week && 'border-edge',
          )}
        />
      ))}
    </div>
  )
}

/** The weeks as holds on a route, going up and down. */
export function WeekPath({
  week,
  weeks,
  selected,
  onChoose,
}: {
  /** The current one, if a Cycle runs. */
  week: number | undefined
  weeks: number
  selected?: number
  onChoose: (week: number) => void
}) {
  return (
    <ol aria-label="Weeks of the plan" className="relative flex justify-between pt-1 pb-3">
      <span
        aria-hidden
        className="absolute inset-x-5 top-1/2 border-t-2 border-dashed border-edge"
      />
      {Array.from({ length: weeks }, (_, i) => i + 1).map((each) => {
        const past = week !== undefined && each < week
        const now = each === week
        return (
          <li key={each} className={clsx('relative', each % 2 === 0 && 'translate-y-2')}>
            <button
              type="button"
              aria-label={`Week ${each}${each === weeks ? ', deload' : ''}${now ? ', this week' : past ? ', done' : ''}`}
              aria-pressed={selected === undefined ? undefined : selected === each}
              onClick={() => onChoose(each)}
              className={clsx(
                'flex size-12 cursor-pointer items-center justify-center rounded-hold border-2 font-bold tabular-nums',
                now ? 'border-accent bg-accent text-on-accent' : 'border-edge bg-card',
                past && 'bg-fill!',
                selected === each && 'outline-3 outline-offset-2 outline-accent',
              )}
            >
              {past ? (
                <Check aria-hidden className="size-5" strokeWidth={3} />
              ) : each === weeks ? (
                <Feather aria-hidden className="size-5" />
              ) : (
                each
              )}
            </button>
          </li>
        )
      })}
    </ol>
  )
}

export function ChooseWeekSheet({ view, onClose }: { view: View; onClose: () => void }) {
  const { plan, week } = view
  return (
    <Sheet title="Go to another week" onClose={onClose}>
      <p>The week you choose starts fresh. Everything you logged stays.</p>
      <Card as="ul" tone="fill" className="divide-y divide-edge">
        {Array.from({ length: plan.weeks }, (_, i) => i + 1).map((each) => (
          <li key={each}>
            <ListRow
              onClick={() => {
                chooseWeek(plan.id, each)
                onClose()
              }}
            >
              <span className="font-bold">
                Week {each}
                {each === plan.weeks && ' · Deload'}
              </span>
              {each === week && <span className="text-muted">This week. Start it again</span>}
            </ListRow>
          </li>
        ))}
      </Card>
    </Sheet>
  )
}

/** The number of Sets in each week, side by side. */
export function SetsPerWeek({
  sets,
  week,
  onChange,
}: {
  sets: number[]
  week?: number | undefined
  onChange: (sets: number[]) => void
}) {
  return (
    <fieldset>
      <legend className="mb-1 text-muted">Sets per week</legend>
      <div className="flex justify-between gap-0.5">
        {sets.map((each, i) => (
          <div
            key={i}
            className={clsx(
              'flex min-w-0 flex-1 flex-col items-center gap-1 rounded-2xl py-1',
              i + 1 === week && 'inset-ring-2 inset-ring-accent',
            )}
          >
            <span className="flex h-6 items-center text-sm text-muted">
              {i === sets.length - 1 ? <Feather aria-label="Deload" className="size-4" /> : i + 1}
            </span>
            <IconButton
              name={`More sets in week ${i + 1}`}
              Icon={Plus}
              className="min-w-11!"
              onClick={() => onChange(sets.with(i, each + 1))}
            />
            <output aria-label={`Sets in week ${i + 1}`} className="text-xl font-bold tabular-nums">
              {each}
            </output>
            <IconButton
              name={`Fewer sets in week ${i + 1}`}
              Icon={Minus}
              className="min-w-11!"
              aria-disabled={each === 1}
              onClick={() => onChange(sets.with(i, Math.max(1, each - 1)))}
            />
          </div>
        ))}
      </div>
    </fieldset>
  )
}

/** For the sheet of a Prescription, of a Routine that is in a Plan. */
export const WeekSets = createContext<
  | {
      plan: Plan
      week: number | undefined
      setsOf: (p: Prescription) => number[]
      change: (id: string, sets: number[]) => void
    }
  | undefined
>(undefined)

const word = (measure: string) => (measure === 'seconds' ? 'seconds' : 'reps')
export const describeCategory = (category: Category, sets: number, step?: string) => {
  const { measureType, min, max } = categories[category]
  return [
    describeDose({ sets: { min: sets, max: sets }, amount: { min, max } } as Prescription, {
      measureType,
    }),
    step,
  ]
    .filter(Boolean)
    .join(' · ')
}

export function Tag({ children, strong = false }: { children: ReactNode; strong?: boolean }) {
  return (
    <span
      className={clsx(
        'inline-block shrink-0 rounded-full border px-2 text-sm font-bold',
        strong ? 'routine-shape' : 'border-edge text-muted',
      )}
    >
      {children}
    </span>
  )
}

/** The Exercises for one category, and the step to start on. */
export function OptionPicker({
  category,
  choice,
  exercises,
  onChange,
  big = false,
}: {
  category: Category
  choice: Choice
  exercises: Exercise[]
  onChange: (choice: Choice) => void
  big?: boolean
}) {
  const group = useId()
  const { fromPlan, others } = optionsFor(category, exercises)
  const chosen = [...fromPlan, ...others].find((o) => o.from === choice.from) ?? fromPlan[0]!
  const { measureType, min, max } = categories[category]
  const [asked, setAsked] = useState(choice.from.startsWith('own:'))
  const row = (o: (typeof fromPlan)[number]) => (
    <label
      key={o.from}
      className={clsx(
        'flex cursor-pointer items-center gap-3 rounded-hold-wide border-2 border-edge px-4 py-2 has-checked:border-accent has-checked:bg-fill has-focus-visible:outline-2 has-focus-visible:outline-accent',
        big ? 'min-h-18' : 'min-h-14',
      )}
    >
      <input
        type="radio"
        name={group}
        className="accent-accent"
        checked={o.from === chosen.from}
        onChange={() => onChange({ from: o.from, step: o.start })}
      />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-bold break-words">{o.name}</span>
        {o.hint && <span className="text-sm text-muted">{o.hint}</span>}
      </span>
      {o.own && !o.from.startsWith('own:') && <Tag>Yours</Tag>}
    </label>
  )
  const hold = measureType === 'seconds'
  return (
    <div className="flex flex-col gap-3">
      <fieldset className="flex flex-col gap-2">
        <legend className="sr-only">Exercise</legend>
        {fromPlan.map(row)}
        {asked && others.map(row)}
      </fieldset>
      {!asked && others.length > 0 && (
        <button
          type="button"
          className="min-h-11 cursor-pointer self-start rounded-hold-wide px-4 text-left font-bold underline underline-offset-4"
          onClick={() => setAsked(true)}
        >
          Use another exercise of mine
        </button>
      )}
      {chosen.ladder.length > 0 ? (
        <fieldset>
          <legend className="mb-2">
            Pick a step you can {hold ? 'hold' : 'do'} for {min} to {max} {word(measureType)} in
            every set.
          </legend>
          <div className="flex flex-wrap gap-2">
            {chosen.ladder.map((step) => (
              <label
                key={step}
                className="flex min-h-11 cursor-pointer items-center rounded-hold-wide border-2 border-edge px-3 font-bold has-checked:border-accent has-checked:bg-accent has-checked:text-on-accent has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent"
              >
                <input
                  type="radio"
                  name={`${group}-step`}
                  className="sr-only"
                  checked={choice.step === step}
                  onChange={() => onChange({ from: chosen.from, step })}
                />
                {step}
              </label>
            ))}
          </div>
        </fieldset>
      ) : (
        <p>
          Pick one you can {hold ? 'hold' : 'do'} for {min} to {max} {word(measureType)} in every
          set.
        </p>
      )}
    </div>
  )
}

const link = 'inline-flex min-h-11 items-center gap-1 font-bold underline underline-offset-4'
export function Credit() {
  return (
    <p className="text-muted">
      Based on the front lever program by Doctor Yaad.{' '}
      <span className="flex gap-4">
        <a className={link} href="https://youtu.be/rx0vr-teG7M" target="_blank" rel="noreferrer">
          Video <ExternalLink aria-hidden className="size-4" />
        </a>
        <a
          className={link}
          href="https://doctoryaad.com/articles/the-most-comprehensive-front-lever-tutorial-program-included"
          target="_blank"
          rel="noreferrer"
        >
          Article <ExternalLink aria-hidden className="size-4" />
        </a>
      </span>
    </p>
  )
}
export function PlanText({ built, intro = true }: { built: BuiltIn; intro?: boolean }) {
  return (
    <div className="flex flex-col gap-3">
      {intro && <p className="text-lg">{built.intro}</p>}
      <ul className="flex flex-col gap-2">
        {built.text.map(([term, text]) => (
          <li key={term}>
            <strong>{term}:</strong> {text}
          </li>
        ))}
      </ul>
      <Credit />
    </div>
  )
}
export function FoldedText({ built, summary }: { built: BuiltIn; summary: string }) {
  return (
    <Disclosure summary={summary}>
      <div className="border-t border-edge p-4">
        <PlanText built={built} />
      </div>
    </Disclosure>
  )
}

/** A button with its word, over the full width. */
export function Wide({
  name,
  ...props
}: Omit<React.ComponentProps<typeof Button>, 'children' | 'shape'>) {
  return (
    <Button name={name} shape="wide" {...props} className={clsx('px-4 py-2', props.className)}>
      {name}
    </Button>
  )
}
