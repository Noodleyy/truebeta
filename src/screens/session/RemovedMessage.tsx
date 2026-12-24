import { restoreSessionExercise, type SessionExercise } from '../../data/sessions.ts'
import { UndoMessage } from '../UndoMessage.tsx'

/** A Session exercise that was taken out, and what it takes to put it back. */
export interface Removed {
  exercise: SessionExercise
  name: string
  index: number
}

/** Says what was removed from the Session, with a way to undo it. */
export function RemovedMessage({
  sessionId,
  removed,
  onUndone,
}: {
  sessionId: string
  removed: Removed | undefined
  onUndone: (removed: Removed) => void
}) {
  return (
    <UndoMessage
      message={removed && `${removed.name} removed`}
      onUndo={async () => {
        if (!removed) return
        await restoreSessionExercise(sessionId, removed.exercise, removed.index)
        onUndone(removed)
      }}
    />
  )
}
