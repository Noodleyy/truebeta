import { useState } from 'react'
import { Navigate } from 'react-router'
import { useRoutinePlan } from '../../data/cycles.ts'
import { useExercises } from '../../data/exercises.ts'
import { leastUsedColour } from '../../data/routineLook.ts'
import { useRoutine, useRoutines } from '../../data/routines.ts'
import { paths } from '../../domain-ui/routes.ts'
import { useBusy } from '../../ui/useBusy.ts'
import { RoutineEditor } from './RoutineEditor.tsx'
import { useRoutineId } from './useRoutineId.ts'

export function NewRoutineScreen() {
  useBusy()
  const exercises = useExercises()
  const routines = useRoutines()
  if (!exercises || !routines) return null
  return <RoutineEditor initialColour={leastUsedColour(routines)} exercises={exercises} />
}

export function EditRoutineScreen() {
  useBusy()
  const id = useRoutineId()
  const routine = useRoutine(id)
  const plan = useRoutinePlan(id)
  const exercises = useExercises()
  // Deleting it from here leaves by itself, with something to say on Home.
  const [leaving, setLeaving] = useState(false)
  if (routine === null && !leaving) return <Navigate to={paths.home()} replace />
  if (!routine || !exercises || plan === undefined) return null
  // Keyed, so that the draft starts over for another Routine.
  return (
    <RoutineEditor
      key={routine.id}
      routine={routine}
      initialColour={routine.colour}
      exercises={exercises}
      plan={plan ?? undefined}
      onLeaving={() => setLeaving(true)}
    />
  )
}
