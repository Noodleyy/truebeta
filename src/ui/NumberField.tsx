import { clsx } from 'clsx'
import type { ComponentProps } from 'react'

/** The one large number, typed with the number keyboard. `compact` makes it smaller. */
export function NumberField({
  label,
  compact = false,
  ...props
}: ComponentProps<'input'> & { label: string; compact?: boolean }) {
  return (
    <input
      type="text"
      inputMode="numeric"
      autoComplete="off"
      aria-label={label}
      className={clsx(
        'min-w-0 border-b-4 border-edge bg-transparent text-center font-bold text-text tabular-nums',
        compact ? 'w-24 text-4xl' : 'w-36 text-7xl',
      )}
      {...props}
    />
  )
}
