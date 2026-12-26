/* eslint-disable react-hooks/refs -- PROTOTYPE */
import { Undo2 } from 'lucide-react'
import { createElement, useId, useLayoutEffect, useRef, useState, type Ref } from 'react'
import { Alert } from './Alert.tsx'
import { IconButton } from './Button.tsx'
import { messageIn, messageOut } from './prototypeMotion.ts'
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
  // PROTOTYPE: keeps the text of a message that is leaving.
  const box = useRef<HTMLDivElement>(null)
  const leavingBox = useRef<HTMLElement>(null)
  const [shown, setShown] = useState(message)
  const [leaving, setLeaving] = useState<string>()
  if (shown !== message) {
    setShown(message)
    setLeaving(message === undefined ? shown : undefined)
  }
  const visible = message !== undefined
  const first = useRef(true)
  useLayoutEffect(() => {
    if (visible && !first.current && box.current) messageIn(box.current)
    first.current = false
  }, [visible])
  useLayoutEffect(() => {
    if (leaving !== undefined && leavingBox.current)
      messageOut(leavingBox.current, () => setLeaving(undefined))
  }, [leaving])
  return (
    <>
      {leaving !== undefined &&
        // A tag of its own, so that no other element changes its shape.
        createElement(
          'x-leaving',
          {
            ref: leavingBox,
            'aria-hidden': true,
            className: cardClass('card', 'flex min-h-16 items-center p-2 pl-4 lg:hidden'),
          },
          leaving,
        )}
      <div
        ref={box}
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
