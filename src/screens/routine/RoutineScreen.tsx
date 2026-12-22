import { Navigate, useParams } from 'react-router'
import { useExercises } from '../../data/exercises.ts'
import { useRoutine } from '../../data/routines.ts'
import { paths } from '../../routes.ts'
import { RoutineEditor } from './RoutineEditor.tsx'

export function NewRoutineScreen() {
  const exercises = useExercises()
  if (!exercises) return null
  return <RoutineEditor exercises={exercises} />
}

export function EditRoutineScreen() {
  const { id = '' } = useParams()
  const routine = useRoutine(id)
  const exercises = useExercises()
  if (routine === null) return <Navigate to={paths.home()} replace />
  if (!routine || !exercises) return null
  // Keyed, so that the draft starts over for another Routine.
  return <RoutineEditor key={routine.id} routine={routine} exercises={exercises} />
}
