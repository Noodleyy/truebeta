import { clsx } from 'clsx'
import type { ReactNode, Ref } from 'react'
import { shortcutTarget } from './shortcutTarget.ts'

/** A place for a Set, with the outline of a hold (docs/ui.md). */
export function SetButton({
  ref,
  colour,
  name,
  logged,
  selected,
  onClick,
  children,
}: {
  ref?: Ref<HTMLButtonElement> | undefined
  /** Which of the three Palette colours, in turn. */
  colour: 1 | 2 | 3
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
      {...shortcutTarget('set')}
      aria-label={name}
      aria-current={selected}
      data-trio={colour}
      onClick={onClick}
      className={clsx(
        'size-12 cursor-pointer rounded-hold border-2 font-bold tabular-nums',
        'border-trio-line',
        logged ? 'bg-trio text-on-trio' : 'bg-trio/20 text-text',
        selected && 'ring-2 ring-trio-line ring-offset-4 ring-offset-surface',
      )}
    >
      {children}
    </button>
  )
}
