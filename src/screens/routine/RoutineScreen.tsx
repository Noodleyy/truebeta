import { useState } from 'react'
import { Navigate } from 'react-router'
import { useExercises } from '../../data/exercises.ts'
import { useRoutine } from '../../data/routines.ts'
import { paths } from '../../routes.ts'
import { useBusy } from '../../update/useBusy.ts'
import { RoutineEditor } from './RoutineEditor.tsx'
import { useRoutineId } from './useRoutineId.ts'

export function NewRoutineScreen() {
  useBusy()
  const exercises = useExercises()
  if (!exercises) return null
  return <RoutineEditor exercises={exercises} />
}

export function EditRoutineScreen() {
  useBusy()
  const routine = useRoutine(useRoutineId())
  const exercises = useExercises()
  // Deleting it from here leaves by itself, with something to say on Home.
  const [leaving, setLeaving] = useState(false)
  if (routine === null && !leaving) return <Navigate to={paths.home()} replace />
  if (!routine || !exercises) return null
  // Keyed, so that the draft starts over for another Routine.
  return (
    <RoutineEditor
      key={routine.id}
      routine={routine}
      exercises={exercises}
      onLeaving={() => setLeaving(true)}
    />
  )
}
