// PROTOTYPE for ticket 208, throwaway. Two screens that do not exist yet, only as a place for the
// button: the Pancake page (ticket 202) and making the plan (ticket 206).
import { ArrowRight, Play, UsersRound } from 'lucide-react'
import { useNavigate } from 'react-router'
import { createExercise, useExercises } from '../data/exercises.ts'
import { createRoutine, updateRoutine, useRoutines } from '../data/routines.ts'
import { startSession } from '../data/sessions.ts'
import { paths } from '../domain-ui/routes.ts'
import { Screen } from '../domain-ui/Screen.tsx'
import { Button } from '../ui/Button.tsx'
import { Card } from '../ui/Card.tsx'
import { ExplainButton } from './Explain.tsx'
import { optionsQuery } from './options.ts'
import { usePlan } from './plan.ts'

const routineName = 'Pancake (prototype)'
const range = ([min, max]: [number, number]) => (min === max ? `${min}` : `${min}-${max}`)

/** A Routine and a Session on this test site, to see the button on the real logging screen. */
function useStartSession() {
  const routines = useRoutines()
  const exercises = useExercises()
  const navigate = useNavigate()
  const { workout } = usePlan()
  return async () => {
    if (!routines || !exercises) return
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
    const fields = {
      name: routineName,
      icon: 'flexibility' as const,
      colour: 2 as const,
      prescriptions,
    }
    const before = routines.find((each) => each.name === routineName)
    if (before) await updateRoutine(before.id, fields)
    const routine = before ? { ...before, ...fields } : await createRoutine(fields)
    const session = await startSession(routine)
    await navigate(paths.session(session.id))
  }
}

export function PancakePage() {
  const { workout } = usePlan()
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
        name="Compare the figures"
        Icon={UsersRound}
        variant="quiet"
        shape="wide"
        onClick={() => void navigate(`/pancake/figures${optionsQuery()}`)}
      >
        Compare the figures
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
