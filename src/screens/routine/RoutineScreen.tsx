import { Navigate } from 'react-router'
import { useExercises } from '../../data/exercises.ts'
import { leastUsedColour } from '../../data/routineLook.ts'
import { useRoutine, useRoutines } from '../../data/routines.ts'
import { paths } from '../../routes.ts'
import { RoutineEditor } from './RoutineEditor.tsx'
import { useRoutineId } from './useRoutineId.ts'

export function NewRoutineScreen() {
  const exercises = useExercises()
  const routines = useRoutines()
  if (!exercises || !routines) return null
  return <RoutineEditor initialColour={leastUsedColour(routines)} exercises={exercises} />
}

export function EditRoutineScreen() {
  const routine = useRoutine(useRoutineId())
  const exercises = useExercises()
  if (routine === null) return <Navigate to={paths.home()} replace />
  if (!routine || !exercises) return null
  // Keyed, so that the draft starts over for another Routine.
  return (
    <RoutineEditor
      key={routine.id}
      routine={routine}
      initialColour={routine.colour}
      exercises={exercises}
    />
  )
}
