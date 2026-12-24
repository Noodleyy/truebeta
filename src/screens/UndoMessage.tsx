import { Undo2 } from 'lucide-react'
import { useId, type Ref } from 'react'
import { Alert } from '../ui/Alert.tsx'
import { IconButton } from '../ui/Button.tsx'
import { useSave } from './useSave.ts'

/** A short line saying what happened, with a way to undo it instead of a question beforehand. */
export function UndoMessage({
  message,
  onUndo,
  undoRef,
}: {
  /** Without one there is nothing to undo. */
  message: string | undefined
  onUndo: () => Promise<void>
  undoRef?: Ref<HTMLButtonElement> | undefined
}) {
  const { error, save } = useSave()
  const messageId = useId()
  return (
    <>
      <div
        className={
          message === undefined
            ? 'sr-only'
            : 'flex items-center justify-between gap-2 rounded-2xl bg-card p-2 pl-4'
        }
      >
        {/* Always there, so that a screen reader hears it change. */}
        <p id={messageId} role="status" className="min-w-0 break-words">
          {message}
        </p>
        {message !== undefined && (
          <IconButton
            ref={undoRef}
            name="Undo"
            Icon={Undo2}
            // Says what it undoes to a screen reader that lands on it.
            aria-describedby={messageId}
            onClick={() => void save(onUndo)}
          />
        )}
      </div>
      {error && <Alert>{error}</Alert>}
    </>
  )
}
