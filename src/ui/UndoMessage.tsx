import { Undo2 } from 'lucide-react'
import { useId, type Ref } from 'react'
import { Alert } from './Alert.tsx'
import { IconButton } from './Button.tsx'
import { useSave } from './useSave.ts'
import { cardClass } from './cardClass.ts'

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
        // Floats from 1024 px, and the screen then makes room below what it holds.
        data-floating={message === undefined ? undefined : true}
        className={
          message === undefined
            ? 'sr-only'
            : cardClass(
                'card',
                'flex items-center justify-between gap-2 p-2 pl-4 lg:fixed lg:bottom-5 lg:left-1/2 lg:z-10 lg:w-max lg:max-w-[min(32rem,calc(100vw-2.5rem))] lg:min-w-80 lg:-translate-x-1/2 lg:bg-text lg:text-surface lg:shadow-lg',
              )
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
            // On the inverted colours of the floating message, also the focus outline.
            className="lg:bg-transparent lg:text-inherit lg:focus-visible:outline-surface"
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
