import type { RefObject } from 'react'
import type { Exercise } from '../../data/exercises.ts'
import type { SessionExercise } from '../../data/sessions.ts'
import { AddedWeight } from './AddedWeight.tsx'
import { ExerciseNote } from './ExerciseNote.tsx'
import { Rpe } from './Rpe.tsx'
import { StepPicker } from './StepPicker.tsx'
import type { ReactNode } from 'react'
import type { Hint } from '../../prototype138/rules.ts'
import { Accepted, ButtonHint } from '../../prototype138/LogHint.tsx'

/** What holds for all Sets of a Session exercise, each set in its own sheet. */
export function ExerciseExtras({
  sessionId,
  current,
  exercise,
  step,
  resting,
  checkButton,
  hint,
  accepted,
}: {
  /** PROTOTYPE, variant B only. */
  hint?: Hint | undefined
  /** PROTOTYPE: just accepted, while there is no room for a line of its own. */
  accepted?: Hint | undefined
  sessionId: string
  current: SessionExercise
  exercise: Exercise
  /** The Progression step the next Set is done on. */
  step: string | undefined
  /** While the Rest timer shows, Added weight and the note give it room. */
  resting: boolean
  checkButton: RefObject<HTMLButtonElement | null>
}) {
  const withHint = (on: boolean, picker: ReactNode) =>
    hint && on ? (
      <ButtonHint
        sessionId={sessionId}
        current={current}
        hint={hint}
        resting={resting}
        checkButton={checkButton}
      >
        {picker}
      </ButtonHint>
    ) : (
      picker
    )
  const hintsWeight = hint?.weight !== undefined
  return (
    <div data-log="extras" className="flex flex-wrap justify-center gap-2">
      {/* Hidden while resting, not left out: the others keep their place, and so their shape. */}
      {withHint(
        hintsWeight,
        <AddedWeight
          key={current.id}
          sessionId={sessionId}
          sessionExerciseId={current.id}
          value={current.addedWeight}
          used={!exercise.noAddedWeight}
          hidden={resting && !hintsWeight}
          nextFocus={checkButton}
        />,
      )}
      {hint && !hint.step && !hintsWeight && withHint(true, null)}
      {exercise.ladder &&
        exercise.ladder.length > 0 &&
        withHint(
          hint?.step !== undefined,
          <StepPicker
            key={`step-${current.id}`}
            sessionId={sessionId}
            sessionExerciseId={current.id}
            ladder={exercise.ladder}
            value={step}
          />,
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
        hidden={resting}
      />
      {accepted && (
        <Accepted
          tight
          sessionId={sessionId}
          current={current}
          hint={accepted}
          resting={resting}
          checkButton={checkButton}
        />
      )}
    </div>
  )
}
