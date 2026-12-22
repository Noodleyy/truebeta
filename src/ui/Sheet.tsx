import { X } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { IconButton } from './Button.tsx'

/**
 * A bottom sheet, open for as long as it is rendered. Closing it returns focus to the control that
 * opened it (docs/screens.md).
 */
export function Sheet({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    const opener = document.activeElement
    dialog?.showModal()
    return () => {
      dialog?.close()
      if (opener instanceof HTMLElement) opener.focus()
    }
  }, [])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      // Fires for Escape. A dialog that is open again (Strict Mode) did not really close.
      onClose={() => {
        if (!ref.current?.open) onClose()
      }}
      className="backdrop:bg-black/50 mx-auto mt-auto mb-0 max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-card p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-text"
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
