import { X } from 'lucide-react'
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useId,
  useRef,
  type ReactNode,
  type RefObject,
} from 'react'
import { sheetIn, sheetOut } from './prototypeMotion.ts'
import { useBusy } from './useBusy.ts'
import { IconButton } from './Button.tsx'

/** A sheet inside this is a part of the screen, in the panel beside it, instead of a dialog. */
export const InPanel = createContext(false)

/**
 * A bottom sheet, from 1024 px a dialog in the middle of the window. Open for as long as it is rendered. Closing it returns focus to the control that
 * opened it (docs/screens.md).
 */
export function Sheet({
  title,
  onClose,
  fallbackFocus,
  children,
}: {
  title: string
  /** Without one, which only a part of the screen may have, there is no Close button. */
  onClose?: (() => void) | undefined
  /** Gets the focus when the control that opened the sheet is gone, or there was none. */
  fallbackFocus?: RefObject<HTMLElement | null> | undefined
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const inPanel = useContext(InPanel)
  useBusy()

  useEffect(() => {
    if (inPanel) return
    const dialog = ref.current
    const opener = document.activeElement
    const fallback = fallbackFocus?.current
    dialog?.showModal()
    if (dialog) sheetIn(dialog, opener)
    return () => {
      dialog?.close()
      if (opener instanceof HTMLElement && opener !== document.body && opener.isConnected)
        opener.focus()
      else fallback?.focus()
    }
  }, [fallbackFocus, inPanel])

  // PROTOTYPE: before React takes the dialog out of the page.
  useLayoutEffect(() => {
    const dialog = ref.current
    return () => {
      if (dialog?.isConnected) sheetOut(dialog)
    }
  }, [inPanel])

  const content = (
    <>
      <header className="flex items-center justify-between gap-2">
        <h2 id={titleId} className="text-xl font-bold break-words">
          {title}
        </h2>
        {onClose && <IconButton name="Close" Icon={X} variant="quiet" onClick={onClose} />}
      </header>
      {children}
    </>
  )

  if (inPanel)
    return (
      <section aria-labelledby={titleId} className="flex flex-col gap-4">
        {content}
      </section>
    )

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      // Fires for Escape. A dialog that is open again (Strict Mode) did not really close.
      // Nor did one that made way for the panel, on crossing 1024 px.
      onClose={({ currentTarget }) => {
        if (currentTarget.isConnected && !currentTarget.open) onClose?.()
      }}
      // PROTOTYPE: Escape and Android's back would hide it before it can leave.
      onCancel={(event) => {
        if (event.target !== event.currentTarget || !onClose) return
        event.preventDefault()
        onClose()
      }}
      className="mx-auto mt-auto mb-0 max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-hold-sheet bg-card p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-text backdrop:bg-backdrop lg:m-auto lg:max-h-[calc(100dvh-4rem)] lg:max-w-lg lg:rounded-hold-panel lg:p-6"
    >
      <div className="flex flex-col gap-4">{content}</div>
    </dialog>
  )
}
