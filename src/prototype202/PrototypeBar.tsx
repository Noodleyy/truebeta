// PROTOTYPE for ticket 202, throwaway. Not part of the design.
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { addBuiltInPlan } from '../data/addPlan.ts'
import { chooseMode, choosePalette, useMode, usePalette } from '../data/appearance.ts'
import { builtInPlans } from '../data/builtInPlans.ts'
import { createExercise } from '../data/exercises.ts'
import { createRoutine } from '../data/routines.ts'
import { firstChoices } from '../test/builtInPlans.ts'
import {
  cards,
  pages,
  setOptions,
  situations,
  useOptions,
  type HomeCard,
  type Page,
  type Situation,
} from './options.ts'
import { beginAt } from './store.ts'

const button = 'min-h-10 min-w-10 cursor-pointer rounded px-2 font-bold'

function Choices<T extends string>({
  name,
  choices,
  value,
  onChange,
}: {
  name: string
  choices: Record<T, string>
  value: T
  onChange: (value: T) => void
}) {
  return (
    <div role="group" aria-label={name}>
      <p className="font-bold">{name}</p>
      <div className="flex flex-wrap gap-1">
        {(Object.entries(choices) as [T, string][]).map(([key, word]) => (
          <button
            key={key}
            type="button"
            aria-pressed={value === key}
            className={`${button} border border-current ${value === key ? 'bg-surface text-text' : ''}`}
            onClick={() => onChange(key)}
          >
            {word}
          </button>
        ))}
      </div>
    </div>
  )
}

/** A front lever plan and a Routine, so that the card does not stand alone on Home. */
async function fillHome() {
  const plan = builtInPlans[0]!
  await addBuiltInPlan(plan, firstChoices(plan), { start: true })
  const exercise = await createExercise({ name: 'Campus board', measureType: 'reps' })
  await createRoutine({
    name: 'Campus',
    icon: 'power',
    colour: 5,
    prescriptions: [
      {
        id: crypto.randomUUID(),
        exerciseId: exercise.id,
        sets: { min: 3, max: 3 },
        amount: { min: 5, max: 5 },
      },
    ],
  })
}

export function PrototypeBar() {
  'use no memo'
  const palette = usePalette()
  const mode = useMode()
  const { page, card, progress, situation } = useOptions()
  const [open, setOpen] = useState(false)
  const [filled, setFilled] = useState('')
  const keys = Object.keys(pages) as Page[]
  const next = (by: number) =>
    setOptions({ page: keys[(keys.indexOf(page) + by + keys.length) % keys.length]! })
  return (
    <div data-prototype-bar className="sticky top-0 z-50 bg-text text-surface shadow-lg">
      <div className="mx-auto flex max-w-2xl items-center gap-1 px-2 text-sm">
        <button
          type="button"
          className={button}
          aria-label="Previous version"
          onClick={() => next(-1)}
        >
          <ChevronLeft aria-hidden />
        </button>
        <button
          type="button"
          className={`${button} my-1 min-w-0 flex-1 truncate border-2 border-current`}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {page}: {pages[page]} · {situations[situation]} {open ? '▴' : '▾'}
        </button>
        <button type="button" className={button} aria-label="Next version" onClick={() => next(1)}>
          <ChevronRight aria-hidden />
        </button>
      </div>
      {open && (
        <div className="mx-auto flex max-h-[80dvh] max-w-2xl flex-col gap-3 overflow-y-auto p-3 text-sm">
          <p>Prototype. Drawn photos and made-up results, in memory only.</p>
          <Choices<Page>
            name="Pancake page"
            choices={pages}
            value={page}
            onChange={(next) => setOptions({ page: next })}
          />
          <Choices<HomeCard>
            name="Card on Home"
            choices={cards}
            value={card}
            onChange={(next) => setOptions({ card: next })}
          />
          <Choices<'yes' | 'no'>
            name="Also a row in Progress"
            choices={{ yes: 'Yes', no: 'No' }}
            value={progress}
            onChange={(next) => setOptions({ progress: next })}
          />
          <Choices<Situation>
            name="Situation (starts afresh)"
            choices={situations}
            value={situation}
            onChange={beginAt}
          />
          <Choices
            name="Palette"
            choices={{ sunset: 'Sunset', pastel: 'Pastel' }}
            value={palette}
            onChange={choosePalette}
          />
          <Choices
            name="Mode"
            choices={{ system: 'System', light: 'Light', dark: 'Dark' }}
            value={mode}
            onChange={chooseMode}
          />
          <button
            type="button"
            className={`${button} self-start border border-current`}
            onClick={() =>
              void fillHome().then(
                () => setFilled('Done: a front lever plan and a routine.'),
                (error: unknown) => setFilled(String(error)),
              )
            }
          >
            Put a front lever plan on Home
          </button>
          {filled && <p role="status">{filled}</p>}
        </div>
      )}
    </div>
  )
}
