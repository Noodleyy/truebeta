import { X } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode, type RefObject } from 'react'
import { useBusy } from './useBusy.ts'
import { IconButton } from './Button.tsx'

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
  onClose: () => void
  /** Gets the focus when the control that opened the sheet is gone, or there was none. */
  fallbackFocus?: RefObject<HTMLElement | null> | undefined
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useBusy()

  useEffect(() => {
    const dialog = ref.current
    const opener = document.activeElement
    const fallback = fallbackFocus?.current
    dialog?.showModal()
    return () => {
      dialog?.close()
      if (opener instanceof HTMLElement && opener !== document.body && opener.isConnected)
        opener.focus()
      else fallback?.focus()
    }
  }, [fallbackFocus])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      // Fires for Escape. A dialog that is open again (Strict Mode) did not really close.
      onClose={() => {
        if (!ref.current?.open) onClose()
      }}
      className="mx-auto mt-auto mb-0 max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-hold-sheet bg-card p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-text backdrop:bg-backdrop lg:m-auto lg:max-h-[calc(100dvh-4rem)] lg:max-w-lg lg:rounded-hold-panel lg:p-6 lg:has-data-floating:mb-28 lg:has-data-floating:max-h-[calc(100dvh-9rem)]"
    >
      <div className="flex flex-col gap-4">
        <header className="flex items-center justify-between gap-2">
          <h2 id={titleId} className="text-xl font-bold break-words">
            {title}
          </h2>
          <IconButton name="Close" Icon={X} variant="quiet" onClick={onClose} />
        </header>
        {children}
      </div>
    </dialog>
  )
}
