import { Undo2 } from 'lucide-react'
import { restoreSessionExercise, type SessionExercise } from '../../data/sessions.ts'
import { Alert } from '../../ui/Alert.tsx'
import { IconButton } from '../../ui/Button.tsx'
import { useSave } from '../useSave.ts'

/** A Session exercise that was taken out, and what it takes to put it back. */
export interface Removed {
  exercise: SessionExercise
  name: string
  index: number
}

/** Says what was removed, with a way to undo it instead of a question beforehand. */
export function RemovedMessage({
  sessionId,
  removed,
  onUndone,
}: {
  sessionId: string
  removed: Removed | undefined
  onUndone: (removed: Removed) => void
}) {
  const { error, save } = useSave()
  const undo = ({ exercise, index }: Removed) => restoreSessionExercise(sessionId, exercise, index)
  return (
    <>
      <div
        className={
          removed
            ? 'flex items-center justify-between gap-2 rounded-2xl bg-card p-2 pl-4'
            : 'sr-only'
        }
      >
        {/* Always there, so that a screen reader hears it change. */}
        <p role="status" className="min-w-0 break-words">
          {removed && `${removed.name} removed`}
        </p>
        {removed && (
          <IconButton
            name="Undo"
            Icon={Undo2}
            onClick={() =>
              void save(async () => {
                await undo(removed)
                onUndone(removed)
              })
            }
          />
        )}
      </div>
      {error && <Alert>{error}</Alert>}
    </>
  )
}
