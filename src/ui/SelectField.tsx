import type { ComponentProps } from 'react'

export function SelectField({ label, ...props }: ComponentProps<'select'> & { label: string }) {
  return (
    <select
      aria-label={label}
      className="min-h-12 w-full min-w-0 rounded-hold-wide border border-edge bg-card px-3 text-text"
      {...props}
    />
  )
}
