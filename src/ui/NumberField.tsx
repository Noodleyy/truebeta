import type { ComponentProps } from 'react'

/** The one large number, typed with the number keyboard. */
export function NumberField({ label, ...props }: ComponentProps<'input'> & { label: string }) {
  return (
    <input
      type="text"
      inputMode="numeric"
      autoComplete="off"
      aria-label={label}
      className="w-36 min-w-0 border-b-4 border-edge bg-transparent text-center text-7xl font-bold text-text tabular-nums"
      {...props}
    />
  )
}
