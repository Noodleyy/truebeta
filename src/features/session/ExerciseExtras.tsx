import type { Exercise } from '../../data/exercises.ts'
import type { SessionExercise } from '../../data/sessions.ts'
import { AddedWeight } from './AddedWeight.tsx'
import { ExerciseNote } from './ExerciseNote.tsx'
import { Rpe } from './Rpe.tsx'
import { StepPicker } from './StepPicker.tsx'

/** What holds for all Sets of a Session exercise, each set in its own sheet. */
export function ExerciseExtras({
  sessionId,
  current,
  exercise,
  step,
}: {
  sessionId: string
  current: SessionExercise
  exercise: Exercise
  /** The Progression step the next Set is done on. */
  step: string | undefined
}) {
  return (
    <div className="flex flex-wrap justify-center gap-2">
      <AddedWeight
        key={current.id}
        sessionId={sessionId}
        sessionExerciseId={current.id}
        value={current.addedWeight}
      />
      {exercise.ladder && exercise.ladder.length > 0 && (
        <StepPicker
          key={`step-${current.id}`}
          sessionId={sessionId}
          sessionExerciseId={current.id}
          ladder={exercise.ladder}
          value={step}
        />
      )}
      <Rpe
        key={`rpe-${current.id}`}
        sessionId={sessionId}
        sessionExerciseId={current.id}
        value={current.rpe}
      />
      <ExerciseNote
        key={`note-${current.id}`}
        sessionId={sessionId}
        sessionExerciseId={current.id}
        value={current.note ?? ''}
      />
    </div>
  )
}
