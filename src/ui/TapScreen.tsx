import { clsx } from 'clsx'
import { useEffect, useRef, type ReactNode } from 'react'
import { closeOnCancel, enter, useLeaving } from './sheetMotion.ts'

/**
 * The whole screen, over everything, for as long as it is rendered. A tap anywhere on it, Enter or
 * Escape presses its one button.
 */
export function TapScreen({
  label,
  action,
  onTap,
  className,
  children,
}: {
  label: string
  /** The accessible name of the button: what a tap does now. */
  action: string
  onTap: () => void
  className?: string
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLeaving(ref, 'tap')

  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    if (dialog) enter(dialog, 'tap')
    return () => dialog?.close()
  }, [])

  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(event) => closeOnCancel(event, onTap)}
      // Fires for an Escape that could not be cancelled. A dialog that is open again (Strict Mode) did not really close.
      onClose={() => {
        if (!ref.current?.open) onTap()
      }}
      className={clsx(
        'm-0 h-dvh max-h-none w-full max-w-none p-[max(1rem,env(safe-area-inset-top))] text-center select-none',
        className,
      )}
    >
      <div className="flex h-full flex-col items-center justify-center gap-4">{children}</div>
      {/* Over what it shows, which stays readable for a screen reader beside it. */}
      <button
        type="button"
        aria-label={action}
        className="absolute inset-0 cursor-pointer focus-visible:-outline-offset-4"
        onClick={onTap}
      />
    </dialog>
  )
}
