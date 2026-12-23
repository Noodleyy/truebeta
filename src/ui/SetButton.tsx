import { clsx } from 'clsx'
import type { ReactNode } from 'react'

/** A place for a Set, with the hold-like outline of docs/colours.md. */
export function SetButton({
  name,
  logged,
  selected,
  onClick,
  children,
}: {
  name: string
  logged: boolean
  selected: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={name}
      aria-current={selected}
      onClick={onClick}
      className={clsx(
        'size-12 cursor-pointer rounded-[46%_54%_52%_48%/53%_47%_53%_47%] border-2 font-bold tabular-nums',
        logged ? 'border-accent bg-accent text-on-accent' : 'border-edge text-muted',
        selected && 'ring-2 ring-accent ring-offset-4 ring-offset-surface',
      )}
    >
      {children}
    </button>
  )
}
