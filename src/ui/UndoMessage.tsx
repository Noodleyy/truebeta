import { Undo2 } from 'lucide-react'
import { useId, useLayoutEffect, useRef, type Ref } from 'react'
import { Alert } from './Alert.tsx'
import { IconButton } from './Button.tsx'
import { easings, isScreenChanging, motionLevel } from './motion.ts'
import { leavingBox, room } from './motionLists.ts'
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
  const box = useMessageMotion(message)
  return (
    <>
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

/**
 * The message makes its own room and gives it back (docs/ui.md, "Motion"). From 1024 px it floats,
 * so there it only fades. It goes by a copy: the box itself is at once what it was.
 */
function useMessageMotion(message: string | undefined) {
  const box = useRef<HTMLDivElement>(null)
  /** Of the message that is shown, for when it is gone. */
  const picture = useRef<HTMLElement>(undefined)
  const leaving = useRef<Element>(undefined)
  const shown = useRef(message !== undefined)
  useLayoutEffect(() => {
    const element = box.current!
    const changed = shown.current !== (message !== undefined)
    shown.current = message !== undefined
    const level = motionLevel()
    const moves = changed && level !== 'off' && !isScreenChanging()
    if (message === undefined) {
      if (moves && picture.current) leaving.current = goOut(picture.current, element, level)
      return
    }
    leaving.current?.remove()
    if (moves) {
      element.animate({ opacity: [0, 1] }, { duration: 150, easing: easings.calm })
      if (level === 'full') element.animate(room(element), { duration: 250, easing: easings.calm })
    }
    const copy = element.cloneNode(true) as HTMLElement
    copy.style.borderRadius = getComputedStyle(element).borderRadius
    picture.current = copy
  }, [message])
  return box
}

function goOut(copy: HTMLElement, place: Element, level: 'full' | 'fade') {
  const box = leavingBox(copy)
  place.before(box)
  const timing: KeyframeAnimationOptions = {
    duration: level === 'full' ? 200 : 150,
    easing: easings.calm,
    fill: 'forwards',
  }
  const gone = copy.animate({ opacity: [1, 0] }, timing)
  if (level === 'full') box.animate(room(box).reverse(), timing).onfinish = () => box.remove()
  // Floating, it takes no room: nor may its box, which would add a gap.
  else {
    box.style.display = 'contents'
    gone.onfinish = () => box.remove()
  }
  return box
}
