import type { RefObject } from 'react'
import type { Exercise } from '../../data/exercises.ts'
import type { SessionExercise } from '../../data/sessions.ts'
import { AddedWeight } from './AddedWeight.tsx'
import { ExerciseNote } from './ExerciseNote.tsx'
import { BackButton, HintedButton, TimeToMakeItHarder } from './ProgressHint.tsx'
import { Rpe } from './Rpe.tsx'
import { StepPicker } from './StepPicker.tsx'
import type { ShownHint } from './useProgressHint.ts'

/** What holds for all Sets of a Session exercise, each set in its own sheet. */
export function ExerciseExtras({
  sessionId,
  current,
  exercise,
  step,
  resting,
  checkButton,
  hint: { offer, harder, accepted },
  compact,
}: {
  sessionId: string
  current: SessionExercise
  exercise: Exercise
  /** The Progression step the next Set is done on. */
  step: string | undefined
  /** While the Rest timer shows, Added weight and the note give it room. */
  resting: boolean
  checkButton: RefObject<HTMLButtonElement | null>
  hint: ShownHint
  /** While resting and on a short screen the way back from an accepted hint is here. */
  compact: boolean
}) {
  const weightOffer = offer?.field === 'addedWeight' ? offer : undefined
  return (
    <div data-log="extras" className="flex flex-wrap justify-center gap-2">
      {/* Hidden while resting, not left out: the others keep their place, and so their shape. */}
      {harder && <TimeToMakeItHarder />}
      <HintedButton key={`weight-${current.id}`} offer={weightOffer}>
        <AddedWeight
          sessionId={sessionId}
          sessionExerciseId={current.id}
          value={current.addedWeight}
          used={!exercise.noAddedWeight}
          // With a hint on it, it stays while resting.
          hidden={resting && !weightOffer}
          nextFocus={checkButton}
        />
      </HintedButton>
      {exercise.ladder && exercise.ladder.length > 0 && (
        <HintedButton
          key={`step-${current.id}`}
          offer={offer?.field === 'step' ? offer : undefined}
        >
          <StepPicker
            sessionId={sessionId}
            sessionExerciseId={current.id}
            ladder={exercise.ladder}
            value={step}
          />
        </HintedButton>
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
      {compact && accepted && <BackButton accepted={accepted} />}
    </div>
  )
}
