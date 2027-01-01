/* eslint-disable */
// PROTOTYPE for ticket 208, throwaway. Two screens that do not exist yet, only as a place for the
// button: the Pancake page (ticket 202) and making the plan (ticket 206).
import { clsx } from 'clsx'
import { ArrowRight, Play } from 'lucide-react'
import { useId, useState } from 'react'
import { useNavigate } from 'react-router'
import { createExercise, useExercises } from '../data/exercises.ts'
import { createRoutine, useRoutines } from '../data/routines.ts'
import { startSession } from '../data/sessions.ts'
import { paths } from '../domain-ui/routes.ts'
import { Screen } from '../domain-ui/Screen.tsx'
import { Button } from '../ui/Button.tsx'
import { Card } from '../ui/Card.tsx'
import { ExplainButton } from './Explain.tsx'
import { optionsQuery } from './options.ts'
import { stretches } from './stretches.ts'

const routineName = 'Pancake (prototype)'
/** In the order of the workout. */
const workout = ['tailor', 'good-morning', 'hang'].map((id) =>
  stretches.find((each) => each.id === id)!,
)
const range = ([min, max]: [number, number]) => (min === max ? `${min}` : `${min}-${max}`)

/** A Routine and a Session on this test site, to see the button on the real logging screen. */
function useStartSession() {
  const routines = useRoutines()
  const exercises = useExercises()
  const navigate = useNavigate()
  return async () => {
    if (!routines || !exercises) return
    let routine = routines.find((each) => each.name === routineName)
    if (!routine) {
      const prescriptions = []
      for (const { name, dose } of workout) {
        const exercise =
          exercises.find((each) => each.name === name) ??
          (await createExercise({ name, measureType: 'reps' }))
        prescriptions.push({
          id: crypto.randomUUID(),
          exerciseId: exercise.id,
          sets: { min: dose.sets[0], max: dose.sets[1] },
          amount: { min: dose.amount[0], max: dose.amount[1] },
          rest: { min: dose.rest, max: dose.rest },
          ...(dose.tempo && { tempo: dose.tempo }),
          ...(dose.kg && { addedWeight: { min: dose.kg, max: dose.kg } }),
        })
      }
      routine = await createRoutine({
        name: routineName,
        icon: 'flexibility',
        colour: 2,
        prescriptions,
      })
    }
    const session = await startSession(routine)
    await navigate(paths.session(session.id))
  }
}

export function PancakePage() {
  const start = useStartSession()
  const navigate = useNavigate()
  return (
    <Screen title="Pancake" back={paths.home()}>
      <h2 className="text-lg font-bold">Your plan</h2>
      <Card as="ul" aria-label="Your plan" className="divide-y divide-edge">
        {workout.map(({ name, sentence, dose }) => (
          <li key={name} className="flex items-center gap-2 py-3 pr-3 pl-4">
            <div className="min-w-0 flex-1">
              <p className="font-bold">{name}</p>
              <p className="text-sm text-muted">{sentence}</p>
              <p className="text-sm">
                {range(dose.sets)} × {range(dose.amount)}
                {dose.kg ? ` · ${dose.kg} kg` : ''}
              </p>
            </div>
            <ExplainButton name={name} />
          </li>
        ))}
      </Card>
      <Button name="Start" Icon={Play} variant="primary" shape="wide" onClick={() => void start()}>
        Start
      </Button>
      <Button
        name="Change your plan"
        Icon={ArrowRight}
        variant="quiet"
        shape="wide"
        onClick={() => void navigate(`/pancake/plan${optionsQuery()}`)}
      >
        Change your plan
      </Button>
    </Screen>
  )
}

const parts = [
  { part: 'Legs', offered: ["Tailor's pose", 'Standing pike good morning'] },
  { part: 'Main stretch', offered: ['Pancake good morning', 'Straddle Jefferson curl'] },
  { part: 'Finish', offered: ['Standing pancake hang', 'Pancake lifts'] },
]
const others: Record<string, string> = {
  'Standing pike good morning': 'Stand with straight legs and bend forward.',
  'Straddle Jefferson curl': 'Stand with your legs wide and slowly roll down.',
  'Pancake lifts': 'Sit with your legs wide and lift them.',
}

export function PlanScreen() {
  return (
    <Screen title="Choose your stretches" back={`/pancake${optionsQuery()}`}>
      <p className="text-muted">Three of the six are drawn in this prototype.</p>
      {parts.map((each) => (
        <PartChoice key={each.part} {...each} />
      ))}
    </Screen>
  )
}

function PartChoice({ part, offered }: (typeof parts)[number]) {
  const name = useId()
  const [chosen, setChosen] = useState(offered[0])
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-lg font-bold">{part}</legend>
      {offered.map((each) => (
        <div
          key={each}
          className={clsx(
            'flex items-center gap-2 rounded-hold-wide border-2 pr-2',
            chosen === each ? 'border-accent bg-fill' : 'border-edge bg-card',
          )}
        >
          <label className="flex min-h-14 min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-[inherit] py-2 pl-4">
            <input
              type="radio"
              name={name}
              checked={chosen === each}
              onChange={() => setChosen(each)}
              className="accent-accent"
            />
            <span>
              <span className="font-bold">{each}</span>
              <span className="block text-sm text-muted">
                {others[each] ?? stretches.find((stretch) => stretch.name === each)?.sentence}
              </span>
            </span>
          </label>
          <ExplainButton name={each} />
        </div>
      ))}
    </fieldset>
  )
}
