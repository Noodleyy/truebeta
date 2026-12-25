import { Flag, Plus } from 'lucide-react'
import { useRef, useState } from 'react'
import type { Exercise } from '../../data/exercises.ts'
import type { RoutineColour } from '../../data/routineLook.ts'
import { addSessionExercise } from '../../data/sessions.ts'
import { AddExerciseSheet } from '../../domain-ui/AddExerciseSheet.tsx'
import { paths } from '../../domain-ui/routes.ts'
import { Screen } from '../../domain-ui/Screen.tsx'
import { IconButton } from '../../ui/Button.tsx'
import { IconLink } from '../../ui/IconLink.tsx'
import { RemovedMessage, type Removed } from './RemovedMessage.tsx'
import { useFromSummary } from './useFromSummary.ts'

/** A Session without Exercises starts by choosing one. */
export function ChooseFirst({
  sessionId,
  name,
  colour,
  exercises,
  removed,
  onRemoved,
}: {
  sessionId: string
  name: string
  colour: RoutineColour | undefined
  exercises: Exercise[]
  removed: Removed | undefined
  onRemoved: (removed: Removed | undefined) => void
}) {
  // The sheet would cover the way to undo.
  const [choosing, setChoosing] = useState(!removed)
  const addButton = useRef<HTMLButtonElement>(null)
  const { back } = useFromSummary(sessionId)
  return (
    <Screen title={name} back={back} colour={colour}>
      <RemovedMessage
        sessionId={sessionId}
        removed={removed}
        onUndone={() => onRemoved(undefined)}
      />
      <div className="flex justify-center gap-4">
        <IconButton
          ref={addButton}
          name="Add exercise"
          Icon={Plus}
          variant="routine"
          onClick={() => setChoosing(true)}
        />
        <IconLink to={paths.summary(sessionId)} name="Finish" Icon={Flag} variant="secondary" />
      </div>
      {choosing && (
        <AddExerciseSheet
          exercises={exercises}
          fallbackFocus={addButton}
          onPick={async (exercise) => {
            await addSessionExercise(sessionId, exercise.id)
            setChoosing(false)
          }}
          onClose={() => setChoosing(false)}
        />
      )}
    </Screen>
  )
}
