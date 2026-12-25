import { clsx } from 'clsx'
import type { ReactNode, Ref } from 'react'

/** A place for a Set, with the hold-like outline of docs/colours.md. */
export function SetButton({
  ref,
  name,
  logged,
  selected,
  onClick,
  children,
}: {
  ref?: Ref<HTMLButtonElement> | undefined
  name: string
  logged: boolean
  selected: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={name}
      aria-current={selected}
      onClick={onClick}
      className={clsx(
        'size-12 cursor-pointer rounded-hold border-2 font-bold tabular-nums',
        logged ? 'border-routine-line bg-routine text-on-routine' : 'border-edge text-muted',
        selected && 'ring-2 ring-routine-line ring-offset-4 ring-offset-surface',
      )}
    >
      {children}
    </button>
  )
}
